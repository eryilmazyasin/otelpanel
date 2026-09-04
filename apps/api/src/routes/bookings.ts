import { createHash, randomBytes, randomUUID } from "node:crypto";

import { and, eq, inArray, lt, gt } from "drizzle-orm";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";

import {
  bookingActionSchema,
  bookingListQuerySchema,
  createBookingSchema,
  getBusinessDate,
  updateBookingSchema,
  type BookingStatus,
} from "@otelpanel/contracts";
import {
  auditLogs,
  bookingGuests,
  bookingRooms,
  bookings,
  folioEntries,
  folios,
  guests,
  housekeepingHistory,
  idempotencyKeys,
  outboxEvents,
  properties,
  roomHousekeeping,
  rooms,
  withTenant,
} from "@otelpanel/db";

import { assertBookingActionDate, assertBookingTransition, calculateNights } from "../domain/booking-state.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";
import { encryptSensitiveValue, hashSensitiveValue } from "../lib/security.js";
import type { BookingView } from "./bookings.types.js";

const activeStatuses: BookingStatus[] = ["tentative", "confirmed", "checked_in"];

const requestHash = (value: unknown) => createHash("sha256").update(JSON.stringify(value, (_key, item) => typeof item === "bigint" ? item.toString() : item)).digest("hex");

const requireIdempotencyKey = (request: FastifyRequest) => {
  const key = request.headers["idempotency-key"];
  if (typeof key !== "string" || key.length < 8 || key.length > 120) {
    throw new AppError(400, "VALIDATION_ERROR", "Mutasyonlarda 8-120 karakterlik Idempotency-Key başlığı zorunludur.");
  }
  return key;
};

const buildBookingViews = (
  bookingRows: Array<typeof bookings.$inferSelect>,
  roomRows: Array<{ id: string; bookingId: string; roomId: string; roomName: string; checkIn: string; checkOut: string; nightlyRateMinor: bigint }>,
  guestRows: Array<{
    bookingId: string;
    guestId: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    identityType: "national_id" | "passport" | "other" | null;
    identityCiphertext: string | null;
  }>,
  folioRows: Array<{ bookingId: string; folioId: string }>,
): BookingView[] => bookingRows.map((booking) => ({
  id: booking.id,
  confirmationCode: booking.confirmationCode,
  status: booking.status,
  currency: booking.currency,
  source: booking.source,
  notes: booking.notes,
  version: booking.version,
  primaryGuest: (() => {
    const guest = guestRows.find((item) => item.bookingId === booking.id);
    return guest ? {
      id: guest.guestId,
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      phone: guest.phone,
      identityType: guest.identityType,
      hasIdentityNumber: Boolean(guest.identityCiphertext),
    } : null;
  })(),
  rooms: roomRows.filter((room) => room.bookingId === booking.id).map((room) => ({
    id: room.id,
    roomId: room.roomId,
    roomName: room.roomName,
    checkIn: room.checkIn,
    checkOut: room.checkOut,
    nightlyRateMinor: room.nightlyRateMinor.toString(),
  })),
  folioId: folioRows.find((folio) => folio.bookingId === booking.id)?.folioId ?? null,
}));

const bookingRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/bookings", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = bookingListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const bookingRows = await tx.selectDistinct({
        id: bookings.id,
        tenantId: bookings.tenantId,
        propertyId: bookings.propertyId,
        confirmationCode: bookings.confirmationCode,
        status: bookings.status,
        currency: bookings.currency,
        source: bookings.source,
        notes: bookings.notes,
        version: bookings.version,
        createdAt: bookings.createdAt,
        updatedAt: bookings.updatedAt,
      }).from(bookings).innerJoin(bookingRooms, eq(bookingRooms.bookingId, bookings.id)).where(and(
        eq(bookings.propertyId, query.propertyId),
        lt(bookingRooms.checkIn, query.to),
        gt(bookingRooms.checkOut, query.from),
      )).orderBy(bookings.createdAt);
      const ids = bookingRows.map((booking) => booking.id);
      if (ids.length === 0) return [];

      const roomRows = await tx.select({
        id: bookingRooms.id,
        bookingId: bookingRooms.bookingId,
        roomId: rooms.id,
        roomName: rooms.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
      }).from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId)).where(inArray(bookingRooms.bookingId, ids));
      const guestRows = await tx.select({
        bookingId: bookingGuests.bookingId,
        guestId: guests.id,
        firstName: guests.firstName,
        lastName: guests.lastName,
        email: guests.email,
        phone: guests.phone,
        identityType: guests.identityType,
        identityCiphertext: guests.identityCiphertext,
      }).from(bookingGuests).innerJoin(guests, eq(guests.id, bookingGuests.guestId)).where(and(
        inArray(bookingGuests.bookingId, ids),
        eq(bookingGuests.isPrimary, true),
      ));
      const folioRows = await tx.select({ bookingId: folios.bookingId, folioId: folios.id }).from(folios).where(inArray(folios.bookingId, ids));
      return buildBookingViews(bookingRows, roomRows, guestRows, folioRows);
    });
    return sendData(request, data);
  });

  app.post("/bookings", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = createBookingSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const idempotencyKey = requireIdempotencyKey(request);
    const hash = requestHash(input);
    const idempotencyId = randomUUID();

    const created = await withTenant(app.db, request.auth, async (tx) => {
      const [existing] = await tx.select().from(idempotencyKeys).where(and(
        eq(idempotencyKeys.tenantId, request.auth.tenantId),
        eq(idempotencyKeys.key, idempotencyKey),
      )).limit(1);
      if (existing) {
        if (existing.requestHash !== hash) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Bu Idempotency-Key farklı bir istek için kullanılmış.");
        if (existing.responseBody) return existing.responseBody;
        throw new AppError(409, "CONFLICT", "Aynı işlem halen devam ediyor.");
      }
      await tx.insert(idempotencyKeys).values({
        id: idempotencyId,
        tenantId: request.auth.tenantId,
        key: idempotencyKey,
        requestHash: hash,
        expiresAt: new Date(Date.now() + 86_400_000),
      });

      const requestedRoomIds = input.rooms.map((room) => room.roomId);
      const ownedRooms = await tx.select({ id: rooms.id }).from(rooms).where(and(
        eq(rooms.propertyId, input.propertyId),
        inArray(rooms.id, requestedRoomIds),
        eq(rooms.isActive, true),
      ));
      if (new Set(ownedRooms.map((room) => room.id)).size !== new Set(requestedRoomIds).size) {
        throw new AppError(400, "VALIDATION_ERROR", "Seçilen odalardan biri bu tesise ait veya aktif değil.");
      }

      const confirmationCode = `OP-${new Date().getUTCFullYear().toString().slice(-2)}${randomBytes(3).toString("hex").toUpperCase()}`;
      const [booking] = await tx.insert(bookings).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        confirmationCode,
        status: input.status,
        currency: input.currency,
        source: input.source,
        notes: input.notes,
      }).returning();
      if (!booking) throw new AppError(500, "INTERNAL_ERROR", "Rezervasyon oluşturulamadı.");

      const [guest] = await tx.insert(guests).values({
        tenantId: request.auth.tenantId,
        firstName: input.primaryGuest.firstName,
        lastName: input.primaryGuest.lastName,
        email: input.primaryGuest.email,
        phone: input.primaryGuest.phone,
        nationalityCode: input.primaryGuest.nationalityCode,
        identityType: input.primaryGuest.identityType,
        identityCiphertext: input.primaryGuest.identityNumber
          ? encryptSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
          : undefined,
        identityHash: input.primaryGuest.identityNumber
          ? hashSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
          : undefined,
      }).returning();
      if (!guest) throw new AppError(500, "INTERNAL_ERROR", "Misafir kaydı oluşturulamadı.");
      await tx.insert(bookingGuests).values({ tenantId: request.auth.tenantId, bookingId: booking.id, guestId: guest.id, isPrimary: true });

      const insertedRooms = await tx.insert(bookingRooms).values(input.rooms.map((room) => ({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        bookingId: booking.id,
        roomId: room.roomId,
        checkIn: room.checkIn,
        checkOut: room.checkOut,
        nightlyRateMinor: room.nightlyRateMinor,
        occupancyStatus: input.status,
      }))).returning();
      const [folio] = await tx.insert(folios).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        bookingId: booking.id,
        currency: input.currency,
      }).returning();
      if (!folio) throw new AppError(500, "INTERNAL_ERROR", "Folyo oluşturulamadı.");
      const initialCharges = input.rooms.map((room) => ({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        folioId: folio.id,
        type: "room_charge" as const,
        amountMinor: room.nightlyRateMinor * BigInt(calculateNights(room.checkIn, room.checkOut)),
        description: `${room.checkIn} – ${room.checkOut} oda ücreti`,
        category: "room",
        createdBy: request.auth.userId,
      })).filter((entry) => entry.amountMinor > 0n);
      if (initialCharges.length > 0) await tx.insert(folioEntries).values(initialCharges);
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        actorUserId: request.auth.userId,
        action: "booking.created",
        entityType: "booking",
        entityId: booking.id,
        metadata: { confirmationCode },
      });
      await tx.insert(outboxEvents).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        topic: "booking.created",
        aggregateId: booking.id,
        payload: { bookingId: booking.id },
      });

      const result = {
        id: booking.id,
        confirmationCode,
        status: booking.status,
        version: booking.version,
        folioId: folio.id,
        rooms: insertedRooms.map((room) => ({ ...room, nightlyRateMinor: room.nightlyRateMinor.toString() })),
        primaryGuest: { id: guest.id, firstName: guest.firstName, lastName: guest.lastName },
      };
      await tx.update(idempotencyKeys).set({ responseStatus: 201, responseBody: result }).where(eq(idempotencyKeys.id, idempotencyId));
      return result;
    });
    return reply.status(201).send(sendData(request, created));
  });

  app.patch("/bookings/:bookingId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = updateBookingSchema.parse(request.body);
    const bookingId = (request.params as { bookingId: string }).bookingId;
    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select().from(bookings).where(and(
        eq(bookings.id, bookingId),
        eq(bookings.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if (current.version !== input.version) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
      if (!activeStatuses.includes(current.status)) {
        throw new AppError(409, "CONFLICT", "Bu durumdaki rezervasyonun bilgileri değiştirilemez.");
      }
      if (input.rooms && current.status === "checked_in") {
        throw new AppError(409, "CONFLICT", "Konaklama başladıktan sonra oda ve tarihler bu ekrandan değiştirilemez.");
      }

      let roomChangeMetadata: Record<string, unknown> | undefined;
      if (input.rooms) {
        const previousRooms = await tx.select({
          roomId: bookingRooms.roomId,
          checkIn: bookingRooms.checkIn,
          checkOut: bookingRooms.checkOut,
          nightlyRateMinor: bookingRooms.nightlyRateMinor,
        }).from(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
        const requestedRoomIds = input.rooms.map((room) => room.roomId);
        const ownedRooms = await tx.select({ id: rooms.id }).from(rooms).where(and(
          eq(rooms.propertyId, current.propertyId),
          inArray(rooms.id, requestedRoomIds),
          eq(rooms.isActive, true),
        ));
        if (new Set(ownedRooms.map((room) => room.id)).size !== new Set(requestedRoomIds).size) {
          throw new AppError(400, "VALIDATION_ERROR", "Seçilen odalardan biri bu tesise ait veya aktif değil.");
        }
        roomChangeMetadata = {
          previousRooms: previousRooms.map((room) => ({ ...room, nightlyRateMinor: room.nightlyRateMinor.toString() })),
          updatedRooms: input.rooms.map((room) => ({ ...room, nightlyRateMinor: room.nightlyRateMinor.toString() })),
        };
        const [folio] = await tx.select().from(folios).where(eq(folios.bookingId, bookingId)).limit(1);
        if (!folio || folio.isClosed) throw new AppError(409, "CONFLICT", "Kapalı veya bulunamayan folyonun konaklama bilgileri değiştirilemez.");
        const existingEntries = await tx.select().from(folioEntries).where(eq(folioEntries.folioId, folio.id));
        const reversedEntryIds = new Set(existingEntries.filter((entry) => entry.type === "reversal" && entry.reversesEntryId).map((entry) => entry.reversesEntryId));
        const activeRoomCharges = existingEntries.filter((entry) => entry.type === "room_charge" && !reversedEntryIds.has(entry.id));
        if (activeRoomCharges.length > 0) {
          await tx.insert(folioEntries).values(activeRoomCharges.map((entry) => ({
            tenantId: request.auth.tenantId,
            propertyId: current.propertyId,
            folioId: folio.id,
            type: "reversal" as const,
            amountMinor: entry.amountMinor,
            description: `${entry.description} düzeltmesi`,
            category: "room",
            reversesEntryId: entry.id,
            createdBy: request.auth.userId,
          })));
        }
        await tx.delete(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
        await tx.insert(bookingRooms).values(input.rooms.map((room) => ({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          bookingId,
          roomId: room.roomId,
          checkIn: room.checkIn,
          checkOut: room.checkOut,
          nightlyRateMinor: room.nightlyRateMinor,
          occupancyStatus: current.status,
        })));
        const revisedCharges = input.rooms.map((room) => ({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          folioId: folio.id,
          type: "room_charge" as const,
          amountMinor: room.nightlyRateMinor * BigInt(calculateNights(room.checkIn, room.checkOut)),
          description: `${room.checkIn} – ${room.checkOut} oda ücreti`,
          category: "room",
          createdBy: request.auth.userId,
        })).filter((entry) => entry.amountMinor > 0n);
        if (revisedCharges.length > 0) await tx.insert(folioEntries).values(revisedCharges);
      }

      if (input.primaryGuest) {
        const [primaryGuest] = await tx.select({ guestId: bookingGuests.guestId }).from(bookingGuests).where(and(
          eq(bookingGuests.bookingId, bookingId),
          eq(bookingGuests.isPrimary, true),
        )).limit(1);
        if (!primaryGuest) throw new AppError(404, "NOT_FOUND", "Rezervasyonun birincil misafiri bulunamadı.");

        await tx.update(guests).set({
          firstName: input.primaryGuest.firstName,
          lastName: input.primaryGuest.lastName,
          email: input.primaryGuest.email,
          phone: input.primaryGuest.phone,
          identityType: input.primaryGuest.identityNumber
            ? input.primaryGuest.identityType ?? "national_id"
            : undefined,
          identityCiphertext: input.primaryGuest.identityNumber
            ? encryptSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
            : undefined,
          identityHash: input.primaryGuest.identityNumber
            ? hashSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
            : undefined,
          updatedAt: new Date(),
        }).where(eq(guests.id, primaryGuest.guestId));
      }

      const [row] = await tx.update(bookings).set({
        notes: input.notes === undefined ? current.notes : input.notes,
        version: current.version + 1,
        updatedAt: new Date(),
      }).where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
      if (!row) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        actorUserId: request.auth.userId,
        action: "booking.updated",
        entityType: "booking",
        entityId: bookingId,
        // Audit metadata deliberately records changed sections without copying PII values.
        metadata: input.primaryGuest
          ? { ...roomChangeMetadata, guestDetailsChanged: true }
          : roomChangeMetadata,
      });
      return row;
    });
    return sendData(request, updated);
  });

  const registerAction = (path: string, targetStatus: BookingStatus) => {
    app.post(path, async (request) => {
      requireRoles(request, ["owner", "manager", "reception"]);
      const input = bookingActionSchema.parse(request.body);
      const bookingId = (request.params as { bookingId: string }).bookingId;
      const idempotencyKey = requireIdempotencyKey(request);
      const hash = requestHash({ bookingId, targetStatus, version: input.version });
      const idempotencyId = randomUUID();
      const updated = await withTenant(app.db, request.auth, async (tx) => {
        const [existing] = await tx.select().from(idempotencyKeys).where(and(
          eq(idempotencyKeys.tenantId, request.auth.tenantId),
          eq(idempotencyKeys.key, idempotencyKey),
        )).limit(1);
        if (existing) {
          if (existing.requestHash !== hash) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Bu Idempotency-Key farklı bir işlem için kullanılmış.");
          if (existing.responseBody) return existing.responseBody;
          throw new AppError(409, "CONFLICT", "Aynı işlem halen devam ediyor.");
        }
        await tx.insert(idempotencyKeys).values({
          id: idempotencyId,
          tenantId: request.auth.tenantId,
          key: idempotencyKey,
          requestHash: hash,
          expiresAt: new Date(Date.now() + 86_400_000),
        });
        const [current] = await tx.select().from(bookings).where(and(
          eq(bookings.id, bookingId),
          eq(bookings.propertyId, request.auth.propertyId),
        )).limit(1);
        if (!current) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
        if (current.version !== input.version) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
        assertBookingTransition(current.status, targetStatus);

        const bookingRoomDates = await tx.select({ checkIn: bookingRooms.checkIn }).from(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
        const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
          .from(properties).where(eq(properties.id, current.propertyId)).limit(1);
        if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
        assertBookingActionDate(targetStatus, bookingRoomDates, getBusinessDate(new Date(), property.timezone, property.businessDayCutoff));

        const [row] = await tx.update(bookings).set({ status: targetStatus, version: current.version + 1, updatedAt: new Date() })
          .where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
        if (!row) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
        await tx.update(bookingRooms).set({ occupancyStatus: targetStatus, updatedAt: new Date() }).where(eq(bookingRooms.bookingId, bookingId));

        if (targetStatus === "checked_out") {
          const occupiedRooms = await tx.select({ roomId: bookingRooms.roomId }).from(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
          for (const occupiedRoom of occupiedRooms) {
            const [housekeeping] = await tx.select({ status: roomHousekeeping.status }).from(roomHousekeeping)
              .where(eq(roomHousekeeping.roomId, occupiedRoom.roomId)).limit(1);
            await tx.update(roomHousekeeping).set({ status: "dirty", note: "Check-out sonrası", changedBy: request.auth.userId, updatedAt: new Date() })
              .where(eq(roomHousekeeping.roomId, occupiedRoom.roomId));
            await tx.insert(housekeepingHistory).values({
              tenantId: request.auth.tenantId,
              propertyId: current.propertyId,
              roomId: occupiedRoom.roomId,
              fromStatus: housekeeping?.status,
              toStatus: "dirty",
              note: "Check-out sonrası",
              changedBy: request.auth.userId,
            });
          }
          await tx.update(folios).set({ isClosed: true, updatedAt: new Date() }).where(eq(folios.bookingId, bookingId));
        }

        await tx.insert(auditLogs).values({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          actorUserId: request.auth.userId,
          action: `booking.${targetStatus}`,
          entityType: "booking",
          entityId: bookingId,
        });
        await tx.insert(outboxEvents).values({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          topic: "booking.status_changed",
          aggregateId: bookingId,
          payload: { bookingId, status: targetStatus },
        });
        await tx.update(idempotencyKeys).set({ responseStatus: 200, responseBody: row }).where(eq(idempotencyKeys.id, idempotencyId));
        return row;
      });
      return sendData(request, updated);
    });
  };

  registerAction("/bookings/:bookingId/confirm", "confirmed");
  registerAction("/bookings/:bookingId/check-in", "checked_in");
  registerAction("/bookings/:bookingId/check-out", "checked_out");
  registerAction("/bookings/:bookingId/cancel", "cancelled");
  registerAction("/bookings/:bookingId/no-show", "no_show");
};

export default bookingRoutes;
