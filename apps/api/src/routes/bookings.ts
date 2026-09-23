import { randomBytes, randomUUID } from "node:crypto";

import { and, asc, count, desc, eq, exists, gt, gte, ilike, inArray, isNull, lt, lte, notExists, or, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import {
  bookingActionSchema,
  bookingHistoryActions,
  bookingHistoryActionSchema,
  bookingListQuerySchema,
  bookingOperationsQuerySchema,
  bookingSourceSchema,
  cancelBookingActionSchema,
  cancellationReasonSchema,
  createBookingSchema,
  extendBookingStaySchema,
  getBusinessDate,
  moveBookingRoomSchema,
  noShowBookingActionSchema,
  reservationListQuerySchema,
  shortenBookingStaySchema,
  upcomingBookingSummaryQuerySchema,
  updateBookingSchema,
  uuidSchema,
  type BookingOperation,
  type BookingStatus,
  type ReservationListResponse,
} from "@otelpanel/contracts";
import {
  auditLogs,
  actualStaySegments,
  actualStayGuestSegments,
  bookingGuests,
  bookingRooms,
  bookings,
  customerProperties,
  customers,
  folioEntries,
  folios,
  housekeepingHistory,
  idempotencyKeys,
  outboxEvents,
  properties,
  roomHousekeeping,
  roomOutOfService,
  roomTypes,
  rooms,
  seasonalRates,
  users,
  withTenant,
} from "@otelpanel/db";

import { assertBookingActionDate, assertBookingTransition, assertGuestIdentitiesComplete, calculateNights, getBookingOperation } from "../domain/booking-state.js";
import { getDailyOccupancyTotals } from "../domain/daily-occupancy.js";
import { getFolioBalance, shouldCloseDepartedFolio } from "../domain/folio-balance.js";
import { getFolioDispositionSummary } from "../domain/folio-disposition.js";
import { normalizeRateSource, resolveBookingRoomPricing } from "../domain/booking-pricing.js";
import { quoteSeasonalRate } from "../domain/seasonal-rates.js";
import { getCustomerEmailLockKey, getCustomerIdentityLockKey, normalizeCustomerEmail, normalizeCustomerName, normalizeCustomerPhone } from "../domain/customer-profile.js";
import { getUpcomingBookingSummary } from "../domain/upcoming-bookings.js";
import { AppError, sendData } from "../lib/api-error.js";
import { createRequestHash, requireIdempotencyKey } from "../lib/idempotency.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";
import { decryptSensitiveValue, encryptSensitiveValue, hashSensitiveValue } from "../lib/security.js";
import type { BookingView } from "./bookings.types.js";

const activeStatuses: BookingStatus[] = ["confirmed", "checked_in"];

const buildBookingViews = (
  bookingRows: Array<typeof bookings.$inferSelect>,
  roomRows: Array<{ id: string; bookingId: string; roomId: string; roomName: string; roomTypeName: string; checkIn: string; checkOut: string; nightlyRateMinor: bigint; baseNightlyRateMinor: bigint; rateSource: string; occupancyStatus: BookingStatus }>,
  guestRows: Array<{
    id: string;
    bookingId: string;
    roomId: string;
    customerId: string;
    isPrimary: boolean;
    occupancyType: "adult" | "child";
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
  isImportantNote: booking.isImportantNote,
  cancellationReason: booking.cancellationReason ? cancellationReasonSchema.parse(booking.cancellationReason) : null,
  cancellationNote: booking.cancellationNote,
  cancelledAt: booking.cancelledAt,
  cancelledBy: booking.cancelledBy,
  version: booking.version,
  primaryGuest: (() => {
    const guest = guestRows.find((item) => item.bookingId === booking.id && item.isPrimary);
    return guest ? {
      id: guest.customerId,
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      phone: guest.phone,
      identityType: guest.identityType,
      hasIdentityNumber: Boolean(guest.identityCiphertext),
    } : null;
  })(),
  guests: guestRows.filter((guest) => guest.bookingId === booking.id).map((guest) => ({
    id: guest.id,
    customerId: guest.customerId,
    roomId: guest.roomId,
    isPrimary: guest.isPrimary,
    occupancyType: guest.occupancyType,
    firstName: guest.firstName,
    lastName: guest.lastName,
    email: guest.email,
    phone: guest.phone,
    identityType: guest.identityType,
    hasIdentityNumber: Boolean(guest.identityCiphertext),
  })),
  rooms: roomRows.filter((room) => room.bookingId === booking.id).map((room) => ({
    id: room.id,
    roomId: room.roomId,
    roomName: room.roomName,
    roomTypeName: room.roomTypeName,
    checkIn: room.checkIn,
    checkOut: room.checkOut,
    nightlyRateMinor: room.nightlyRateMinor.toString(),
    baseNightlyRateMinor: room.baseNightlyRateMinor.toString(),
    rateSource: normalizeRateSource(room.rateSource),
    occupancyStatus: room.occupancyStatus,
  })),
  folioId: folioRows.find((folio) => folio.bookingId === booking.id)?.folioId ?? null,
}));

const bookingRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/bookings/upcoming-summary", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = upcomingBookingSummaryQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const data = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      const activeBookingRooms = await tx.select({
        bookingId: bookingRooms.bookingId,
        bookingStatus: bookings.status,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
      }).from(bookings).innerJoin(bookingRooms, eq(bookingRooms.bookingId, bookings.id)).where(and(
        eq(bookings.propertyId, query.propertyId),
        inArray(bookings.status, activeStatuses),
        inArray(bookingRooms.occupancyStatus, activeStatuses),
      ));
      // Rezervasyon seviyesindeki check-in tüm odaları kapsadığı için özet her rezervasyonu en geç oda girişinde bir kez sayar.
      return getUpcomingBookingSummary(activeBookingRooms, businessDate);
    });
    return sendData(request, data);
  });

  app.get("/bookings/operations", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = bookingOperationsQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);

      const inventoryRoomRows = await tx.select({ id: rooms.id, isActive: rooms.isActive })
        .from(rooms)
        .where(eq(rooms.propertyId, query.propertyId));
      const activeRoomIds = inventoryRoomRows.filter((room) => room.isActive).map((room) => room.id);
      const outOfServiceRows = await tx.selectDistinct({ roomId: roomOutOfService.roomId })
        .from(roomOutOfService)
        .where(and(
          eq(roomOutOfService.propertyId, query.propertyId),
          isNull(roomOutOfService.cancelledAt),
          lte(roomOutOfService.startsOn, businessDate),
          gt(roomOutOfService.endsOn, businessDate),
        ));
      const occupiedRoomRows = await tx.selectDistinct({ roomId: bookingRooms.roomId })
        .from(bookingRooms)
        .innerJoin(bookings, eq(bookings.id, bookingRooms.bookingId))
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .where(and(
          eq(bookingRooms.propertyId, query.propertyId),
          eq(bookings.status, "checked_in"),
          eq(bookingRooms.occupancyStatus, "checked_in"),
          eq(rooms.isActive, true),
          lte(bookingRooms.checkIn, businessDate),
          gt(bookingRooms.checkOut, businessDate),
        ));
      // Doluluk yalnızca o işletme gününde satışa açık olan aktif odalar üzerinden hesaplanır.
      const occupancy = getDailyOccupancyTotals({
        totalRoomCount: inventoryRoomRows.length,
        activeRoomIds,
        outOfServiceRoomIds: outOfServiceRows.map((room) => room.roomId),
        occupiedRoomIds: occupiedRoomRows.map((room) => room.roomId),
      });

      const bookingRows = await tx.select({
        id: bookings.id,
        version: bookings.version,
        confirmationCode: bookings.confirmationCode,
        status: bookings.status,
        currency: bookings.currency,
        notes: bookings.notes,
        isImportantNote: bookings.isImportantNote,
      }).from(bookings).where(and(
        eq(bookings.propertyId, query.propertyId),
        inArray(bookings.status, activeStatuses),
      )).orderBy(bookings.createdAt);
      const bookingIds = bookingRows.map((booking) => booking.id);
      const roomRows = bookingIds.length > 0 ? await tx.select({
        bookingId: bookingRooms.bookingId,
        roomName: rooms.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        housekeepingStatus: roomHousekeeping.status,
        occupancyStatus: bookingRooms.occupancyStatus,
      }).from(bookingRooms)
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .leftJoin(roomHousekeeping, eq(roomHousekeeping.roomId, rooms.id))
        .where(inArray(bookingRooms.bookingId, bookingIds)) : [];
      const guestRows = bookingIds.length > 0 ? await tx.select({
        bookingId: bookingGuests.bookingId,
        isPrimary: bookingGuests.isPrimary,
        firstName: bookingGuests.firstName,
        lastName: bookingGuests.lastName,
        phone: bookingGuests.phone,
        identityCiphertext: bookingGuests.identityCiphertext,
      }).from(bookingGuests).where(inArray(bookingGuests.bookingId, bookingIds)) : [];
      const operationFolioRows = bookingIds.length > 0 ? await tx.select({
        id: folios.id,
        bookingId: folios.bookingId,
      }).from(folios).where(inArray(folios.bookingId, bookingIds)) : [];
      const operationFolioIds = operationFolioRows.map((folio) => folio.id);
      const operationFolioEntryRows = operationFolioIds.length > 0
        ? await tx.select({
          folioId: folioEntries.folioId,
          type: folioEntries.type,
          amountMinor: folioEntries.amountMinor,
        }).from(folioEntries).where(inArray(folioEntries.folioId, operationFolioIds))
        : [];

      const operations: BookingOperation[] = [];
      for (const booking of bookingRows) {
        const bookingRoomRows = roomRows.filter((room) => room.bookingId === booking.id && (
          booking.status !== "checked_in" || room.occupancyStatus === "checked_in"
        ));
        const operation = getBookingOperation(booking.status, bookingRoomRows, businessDate);
        if (!operation || (booking.status !== "confirmed" && booking.status !== "checked_in")) continue;
        const bookingGuestRows = guestRows.filter((guest) => guest.bookingId === booking.id);
        const primaryGuest = bookingGuestRows.find((guest) => guest.isPrimary);
        const bookingFolio = operationFolioRows.find((folio) => folio.bookingId === booking.id);
        const folioBalanceMinor = bookingFolio
          ? getFolioBalance(operationFolioEntryRows.filter((entry) => entry.folioId === bookingFolio.id))
          : null;
        // Oda hazırlığı bilgilendiricidir; mevcut check-in engeli yalnızca tarih ve kimlik kurallarından gelir.
        const unreadyRoomNames = bookingRoomRows
          .filter((room) => room.housekeepingStatus !== "clean" && room.housekeepingStatus !== "inspected")
          .map((room) => room.roomName);
        operations.push({
          bookingId: booking.id,
          version: booking.version,
          confirmationCode: booking.confirmationCode,
          status: booking.status,
          ...operation,
          primaryGuestName: primaryGuest ? `${primaryGuest.firstName} ${primaryGuest.lastName}` : null,
          primaryGuestPhone: primaryGuest?.phone ?? null,
          roomNames: bookingRoomRows.map((room) => room.roomName),
          currency: booking.currency,
          folioBalanceMinor: folioBalanceMinor?.toString() ?? null,
          missingIdentityGuestCount: bookingGuestRows.filter((guest) => !guest.identityCiphertext).length,
          unreadyRoomNames,
          notes: booking.notes,
          isImportantNote: booking.isImportantNote,
        });
      }
      return { businessDate, operations, occupancy };
    });
    return sendData(request, data);
  });

  app.get("/bookings/search", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = reservationListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx): Promise<ReservationListResponse> => {
      const searchTerm = `%${query.search}%`;
      const searchCondition = query.search ? or(
        ilike(bookings.confirmationCode, searchTerm),
        ilike(bookings.notes, searchTerm),
        exists(tx.select({ id: bookingGuests.id }).from(bookingGuests).where(and(
          eq(bookingGuests.bookingId, bookings.id),
          or(
            ilike(sql<string>`concat(${bookingGuests.firstName}, ' ', ${bookingGuests.lastName})`, searchTerm),
            ilike(bookingGuests.phone, searchTerm),
            ilike(bookingGuests.email, searchTerm),
          ),
        ))),
        exists(tx.select({ id: bookingRooms.id }).from(bookingRooms)
          .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
          .where(and(eq(bookingRooms.bookingId, bookings.id), ilike(rooms.name, searchTerm)))),
      ) : undefined;
      // A date filter matches any reservation occupying at least one room during the selected inclusive calendar range.
      const stayRangeCondition = query.from || query.to ? exists(
        tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.bookingId, bookings.id),
          query.from ? gt(bookingRooms.checkOut, query.from) : undefined,
          query.to ? lte(bookingRooms.checkIn, query.to) : undefined,
        )),
      ) : undefined;
      // Planned arrival is the latest room check-in because reservation-level check-in applies to every assigned room.
      const arrivalRangeCondition = query.arrivalFrom || query.arrivalTo ? and(
        query.arrivalFrom ? exists(
          tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
            eq(bookingRooms.bookingId, bookings.id),
            gte(bookingRooms.checkIn, query.arrivalFrom),
          )),
        ) : undefined,
        query.arrivalTo ? notExists(
          tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
            eq(bookingRooms.bookingId, bookings.id),
            gt(bookingRooms.checkIn, query.arrivalTo),
          )),
        ) : undefined,
      ) : undefined;
      const departureRangeCondition = query.departureFrom || query.departureTo ? and(
        inArray(bookings.status, activeStatuses),
        exists(tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.bookingId, bookings.id),
          inArray(bookingRooms.occupancyStatus, activeStatuses),
          query.departureFrom ? gte(bookingRooms.checkOut, query.departureFrom) : undefined,
          query.departureTo ? lte(bookingRooms.checkOut, query.departureTo) : undefined,
        ))),
      ) : undefined;
      const baseCondition = and(
        eq(bookings.propertyId, query.propertyId),
        searchCondition,
        stayRangeCondition,
        arrivalRangeCondition,
        departureRangeCondition,
        query.source === "all" ? undefined : eq(bookings.source, query.source),
      );
      const statusCondition = query.status === "all" ? undefined : eq(bookings.status, query.status);
      const filteredCondition = and(baseCondition, statusCondition);
      const firstCheckIn = sql<string>`(select min(${bookingRooms.checkIn}) from ${bookingRooms} where ${bookingRooms.bookingId} = ${bookings.id})`;
      const lastCheckOut = sql<string>`(select max(${bookingRooms.checkOut}) from ${bookingRooms} where ${bookingRooms.bookingId} = ${bookings.id})`;
      const bookingOrder = (() => {
        switch (query.sort) {
          case "created_asc": return [asc(bookings.createdAt), asc(bookings.id)];
          case "check_in_asc": return [asc(firstCheckIn), asc(bookings.createdAt), asc(bookings.id)];
          case "check_in_desc": return [desc(firstCheckIn), desc(bookings.createdAt), desc(bookings.id)];
          case "check_out_asc": return [asc(lastCheckOut), asc(bookings.createdAt), asc(bookings.id)];
          case "check_out_desc": return [desc(lastCheckOut), desc(bookings.createdAt), desc(bookings.id)];
          case "created_desc": return [desc(bookings.createdAt), desc(bookings.id)];
        }
      })();

      const [totalRow, countRows, bookingRows] = await Promise.all([
        tx.select({ value: count() }).from(bookings).where(filteredCondition),
        tx.select({ status: bookings.status, value: count() }).from(bookings).where(baseCondition).groupBy(bookings.status),
        tx.select({
          id: bookings.id,
          confirmationCode: bookings.confirmationCode,
          status: bookings.status,
          currency: bookings.currency,
          source: bookings.source,
          notes: bookings.notes,
          isImportantNote: bookings.isImportantNote,
        }).from(bookings)
          .where(filteredCondition)
          .orderBy(...bookingOrder)
          .limit(query.limit)
          .offset(query.offset),
      ]);
      const counts = {
        all: countRows.reduce((total, row) => total + row.value, 0),
        confirmed: 0,
        checked_in: 0,
        checked_out: 0,
        cancelled: 0,
        no_show: 0,
      };
      countRows.forEach((row) => { counts[row.status] = row.value; });
      const bookingIds = bookingRows.map((booking) => booking.id);
      if (bookingIds.length === 0) return { items: [], total: totalRow[0]?.value ?? 0, counts };

      const [roomRows, guestRows, folioRows, reservationFolioEntryRows] = await Promise.all([
        tx.select({
          bookingId: bookingRooms.bookingId,
          roomName: rooms.name,
          checkIn: bookingRooms.checkIn,
          checkOut: bookingRooms.checkOut,
        }).from(bookingRooms)
          .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
          .where(inArray(bookingRooms.bookingId, bookingIds)),
        tx.select({
          bookingId: bookingGuests.bookingId,
          isPrimary: bookingGuests.isPrimary,
          firstName: bookingGuests.firstName,
          lastName: bookingGuests.lastName,
          phone: bookingGuests.phone,
          email: bookingGuests.email,
        }).from(bookingGuests).where(inArray(bookingGuests.bookingId, bookingIds)),
        tx.select({ id: folios.id, bookingId: folios.bookingId })
          .from(folios)
          .where(inArray(folios.bookingId, bookingIds)),
        tx.select({
          bookingId: folios.bookingId,
          type: folioEntries.type,
          amountMinor: folioEntries.amountMinor,
        }).from(folioEntries)
          .innerJoin(folios, eq(folios.id, folioEntries.folioId))
          .where(inArray(folios.bookingId, bookingIds)),
      ]);

      return {
        items: bookingRows.map((booking) => {
          const assignedRooms = roomRows.filter((room) => room.bookingId === booking.id);
          const assignedGuests = guestRows.filter((guest) => guest.bookingId === booking.id);
          const primaryGuest = assignedGuests.find((guest) => guest.isPrimary);
          const bookingFolio = folioRows.find((folio) => folio.bookingId === booking.id);
          return {
            ...booking,
            source: bookingSourceSchema.catch("other").parse(booking.source),
            primaryGuestName: primaryGuest ? `${primaryGuest.firstName} ${primaryGuest.lastName}` : null,
            primaryGuestPhone: primaryGuest?.phone ?? null,
            primaryGuestEmail: primaryGuest?.email ?? null,
            roomNames: [...new Set(assignedRooms.map((room) => room.roomName))],
            guestCount: assignedGuests.length,
            folioBalanceMinor: bookingFolio
              ? getFolioBalance(reservationFolioEntryRows.filter((entry) => entry.bookingId === booking.id)).toString()
              : null,
            checkIn: assignedRooms.map((room) => room.checkIn).sort()[0]!,
            checkOut: assignedRooms.map((room) => room.checkOut).sort().at(-1)!,
          };
        }),
        total: totalRow[0]?.value ?? 0,
        counts,
      };
    });
    return sendData(request, data);
  });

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
        isImportantNote: bookings.isImportantNote,
        cancellationReason: bookings.cancellationReason,
        cancellationNote: bookings.cancellationNote,
        cancelledAt: bookings.cancelledAt,
        cancelledBy: bookings.cancelledBy,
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
        roomTypeName: roomTypes.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
        baseNightlyRateMinor: bookingRooms.baseNightlyRateMinor,
        rateSource: bookingRooms.rateSource,
        occupancyStatus: bookingRooms.occupancyStatus,
      }).from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId)).innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId)).where(inArray(bookingRooms.bookingId, ids));
      const guestRows = await tx.select({
        id: bookingGuests.id,
        bookingId: bookingGuests.bookingId,
        roomId: bookingGuests.roomId,
        customerId: bookingGuests.customerId,
        isPrimary: bookingGuests.isPrimary,
        occupancyType: bookingGuests.occupancyType,
        firstName: bookingGuests.firstName,
        lastName: bookingGuests.lastName,
        email: bookingGuests.email,
        phone: bookingGuests.phone,
        identityType: bookingGuests.identityType,
        identityCiphertext: bookingGuests.identityCiphertext,
      }).from(bookingGuests).where(inArray(bookingGuests.bookingId, ids));
      const folioRows = await tx.select({ bookingId: folios.bookingId, folioId: folios.id }).from(folios).where(inArray(folios.bookingId, ids));
      return buildBookingViews(bookingRows, roomRows, guestRows, folioRows);
    });
    return sendData(request, data);
  });

  app.get("/bookings/:bookingId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const bookingId = uuidSchema.parse((request.params as { bookingId: string }).bookingId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const bookingRows = await tx.select().from(bookings).where(and(
        eq(bookings.id, bookingId),
        eq(bookings.propertyId, request.auth.propertyId),
      )).limit(1);
      if (bookingRows.length === 0) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");

      const roomRows = await tx.select({
        id: bookingRooms.id,
        bookingId: bookingRooms.bookingId,
        roomId: rooms.id,
        roomName: rooms.name,
        roomTypeName: roomTypes.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
        baseNightlyRateMinor: bookingRooms.baseNightlyRateMinor,
        rateSource: bookingRooms.rateSource,
        occupancyStatus: bookingRooms.occupancyStatus,
      }).from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId)).innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId)).where(eq(bookingRooms.bookingId, bookingId));
      const guestRows = await tx.select({
        id: bookingGuests.id,
        bookingId: bookingGuests.bookingId,
        roomId: bookingGuests.roomId,
        customerId: bookingGuests.customerId,
        isPrimary: bookingGuests.isPrimary,
        occupancyType: bookingGuests.occupancyType,
        firstName: bookingGuests.firstName,
        lastName: bookingGuests.lastName,
        email: bookingGuests.email,
        phone: bookingGuests.phone,
        identityType: bookingGuests.identityType,
        identityCiphertext: bookingGuests.identityCiphertext,
      }).from(bookingGuests).where(eq(bookingGuests.bookingId, bookingId));
      const folioRows = await tx.select({ bookingId: folios.bookingId, folioId: folios.id }).from(folios).where(eq(folios.bookingId, bookingId));
      return buildBookingViews(bookingRows, roomRows, guestRows, folioRows)[0]!;
    });
    return sendData(request, data);
  });

  app.get("/bookings/:bookingId/history", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const bookingId = uuidSchema.parse((request.params as { bookingId: string }).bookingId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const [booking] = await tx.select({ id: bookings.id }).from(bookings).where(and(
        eq(bookings.id, bookingId),
        eq(bookings.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!booking) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");

      const bookingHistoryRows = await tx.select({
        id: auditLogs.id,
        action: auditLogs.action,
        actorName: users.name,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      }).from(auditLogs)
        .innerJoin(users, eq(users.id, auditLogs.actorUserId))
        .where(and(
          eq(auditLogs.propertyId, request.auth.propertyId),
          eq(auditLogs.entityType, "booking"),
          eq(auditLogs.entityId, bookingId),
          inArray(auditLogs.action, [...bookingHistoryActions]),
        ))
        .orderBy(desc(auditLogs.createdAt));

      const [folio] = await tx.select({ id: folios.id }).from(folios).where(eq(folios.bookingId, bookingId)).limit(1);
      const financialRows = folio ? await tx.select({
        id: folioEntries.id,
        type: folioEntries.type,
        amountMinor: folioEntries.amountMinor,
        description: folioEntries.description,
        category: folioEntries.category,
        paymentMethod: folioEntries.paymentMethod,
        reversesEntryId: folioEntries.reversesEntryId,
        actorName: users.name,
        createdAt: folioEntries.createdAt,
      }).from(folioEntries)
        .innerJoin(users, eq(users.id, folioEntries.createdBy))
        .where(and(
          eq(folioEntries.folioId, folio.id),
          inArray(folioEntries.type, ["extra", "payment", "refund", "reversal"]),
        ))
        .orderBy(desc(folioEntries.createdAt)) : [];
      const financialEntryById = new Map(financialRows.map((entry) => [entry.id, entry]));
      const financialHistoryRows = financialRows.map((entry) => ({
        id: entry.id,
        action: bookingHistoryActionSchema.parse(entry.type === "reversal" ? "folio.entry_reversed" : `folio.${entry.type}_added`),
        actorName: entry.actorName,
        metadata: {
          amountMinor: entry.amountMinor.toString(),
          description: entry.description,
          category: entry.category,
          paymentMethod: entry.paymentMethod,
          reversedDescription: entry.reversesEntryId ? financialEntryById.get(entry.reversesEntryId)?.description ?? null : null,
          reason: entry.type === "reversal" ? entry.description.replace(/^Ücret iptali:\s*/, "") : null,
        },
        createdAt: entry.createdAt.toISOString(),
      }));
      const bookingHistory = bookingHistoryRows.map((row) => ({
        ...row,
        action: bookingHistoryActionSchema.parse(row.action),
        metadata: typeof row.metadata === "object" && row.metadata !== null && !Array.isArray(row.metadata) ? row.metadata : {},
        createdAt: row.createdAt.toISOString(),
      }));
      return [...bookingHistory, ...financialHistoryRows].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    });
    return sendData(request, data);
  });

  app.post("/bookings/:bookingId/guests/:guestId/identity/reveal", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const routeParams = request.params as { bookingId: string; guestId: string };
    const bookingId = uuidSchema.parse(routeParams.bookingId);
    const guestId = uuidSchema.parse(routeParams.guestId);
    const revealed = await withTenant(app.db, request.auth, async (tx) => {
      const [guest] = await tx.select({
        id: bookingGuests.id,
        identityCiphertext: bookingGuests.identityCiphertext,
      }).from(bookingGuests).where(and(
        eq(bookingGuests.id, guestId),
        eq(bookingGuests.bookingId, bookingId),
        eq(bookingGuests.tenantId, request.auth.tenantId),
        eq(bookingGuests.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!guest) throw new AppError(404, "NOT_FOUND", "Konaklayan bu rezervasyonda bulunamadı.");
      if (!guest.identityCiphertext) throw new AppError(409, "CONFLICT", "Konaklayanın kayıtlı kimlik veya pasaport numarası bulunmuyor.");

      let identityNumber: string;
      try {
        identityNumber = decryptSensitiveValue(guest.identityCiphertext, app.config.PII_ENCRYPTION_KEY);
      } catch {
        // A rotated/mismatched key or damaged ciphertext must never surface as a generic response or a false reveal audit.
        throw new AppError(409, "CONFLICT", "Kimlik bilgisi mevcut şifreleme anahtarıyla açılamadı. Bilgiyi yeniden kaydedin veya sistem yöneticisine başvurun.");
      }

      try {
        await tx.insert(auditLogs).values({
          tenantId: request.auth.tenantId,
          propertyId: request.auth.propertyId,
          actorUserId: request.auth.userId,
          action: "booking_guest.identity_revealed",
          entityType: "booking_guest",
          entityId: guest.id,
          // The audit record captures purpose and scope without ever copying the revealed value.
          metadata: { bookingId, purpose: "identity_verification" },
        });
      } catch {
        // Revealing without an audit trail is not allowed, even when decryption itself succeeds.
        throw new AppError(500, "INTERNAL_ERROR", "Kimlik görüntüleme kaydı oluşturulamadığı için bilgi gösterilemedi.");
      }
      return {
        identityNumber,
        expiresInSeconds: 30,
      };
    });

    reply.header("Cache-Control", "no-store, max-age=0");
    reply.header("Pragma", "no-cache");
    return sendData(request, revealed);
  });

  app.post("/bookings", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = createBookingSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const idempotencyKey = requireIdempotencyKey(request);
    const hash = createRequestHash(input);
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
      const ownedRooms = await tx.select({
        id: rooms.id,
        name: rooms.name,
        roomTypeId: roomTypes.id,
        capacityAdults: roomTypes.capacityAdults,
        capacityChildren: roomTypes.capacityChildren,
        defaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
      }).from(rooms).innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId)).where(and(
        eq(rooms.propertyId, input.propertyId),
        inArray(rooms.id, requestedRoomIds),
        eq(rooms.isActive, true),
      ));
      if (new Set(ownedRooms.map((room) => room.id)).size !== new Set(requestedRoomIds).size) {
        throw new AppError(400, "VALIDATION_ERROR", "Seçilen odalardan biri bu tesise ait veya aktif değil.");
      }
      for (const roomId of [...new Set(requestedRoomIds)].sort()) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${roomId}:inventory`}, 0))`);
      }

      const requestedStayPredicates = input.rooms.map((room) => and(
        eq(bookingRooms.roomId, room.roomId),
        lt(bookingRooms.checkIn, room.checkOut),
        gt(bookingRooms.checkOut, room.checkIn),
      ));
      const bookingConflicts = await tx.selectDistinct({ roomId: bookingRooms.roomId }).from(bookingRooms).where(and(
        inArray(bookingRooms.occupancyStatus, activeStatuses),
        or(...requestedStayPredicates),
      ));
      const outOfServicePredicates = input.rooms.map((room) => and(
        eq(roomOutOfService.roomId, room.roomId),
        lt(roomOutOfService.startsOn, room.checkOut),
        gt(roomOutOfService.endsOn, room.checkIn),
      ));
      const outOfServiceConflicts = await tx.selectDistinct({ roomId: roomOutOfService.roomId }).from(roomOutOfService).where(
        and(isNull(roomOutOfService.cancelledAt), or(...outOfServicePredicates)),
      );
      const unavailableRoomIds = new Set([
        ...bookingConflicts.map((conflict) => conflict.roomId),
        ...outOfServiceConflicts.map((conflict) => conflict.roomId),
      ]);
      if (unavailableRoomIds.size > 0) {
        const unavailableRoomNames = ownedRooms
          .filter((room) => unavailableRoomIds.has(room.id))
          .map((room) => `Oda ${room.name}`)
          .join(", ");
        // The exclusion constraint remains the concurrency-safe final guard; this check provides actionable room names before writes begin.
        throw new AppError(409, "CONFLICT", `${unavailableRoomNames} seçilen tarih aralığında müsait değil.`);
      }

      const requestedGuests = [input.primaryGuest, ...input.additionalGuests];
      for (const room of ownedRooms) {
        const adultCount = requestedGuests.filter((guest) => guest.roomId === room.id && guest.occupancyType === "adult").length;
        const childCount = requestedGuests.filter((guest) => guest.roomId === room.id && guest.occupancyType === "child").length;
        if (adultCount > room.capacityAdults || childCount > room.capacityChildren) {
          throw new AppError(400, "VALIDATION_ERROR", `Seçilen oda en fazla ${room.capacityAdults} yetişkin ve ${room.capacityChildren} çocuk kabul eder.`);
        }
      }

      const confirmationCode = `OP-${new Date().getUTCFullYear().toString().slice(-2)}${randomBytes(3).toString("hex").toUpperCase()}`;
      const [booking] = await tx.insert(bookings).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        confirmationCode,
        status: "confirmed",
        currency: input.currency,
        source: input.source,
        notes: input.notes,
        isImportantNote: input.isImportantNote,
      }).returning();
      if (!booking) throw new AppError(500, "INTERNAL_ERROR", "Rezervasyon oluşturulamadı.");

      const requestedNormalizedEmail = normalizeCustomerEmail(input.primaryGuest.email);
      const requestedIdentityHash = input.primaryGuest.identityNumber
        ? hashSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
        : null;
      const requestedIdentityCiphertext = input.primaryGuest.identityNumber
        ? encryptSensitiveValue(input.primaryGuest.identityNumber, app.config.PII_ENCRYPTION_KEY)
        : null;
      let customer: typeof customers.$inferSelect | undefined;

      if (input.primaryGuest.customerId) {
        [customer] = await tx.select({
          id: customers.id,
          tenantId: customers.tenantId,
          firstName: customers.firstName,
          lastName: customers.lastName,
          email: customers.email,
          phone: customers.phone,
          normalizedEmail: customers.normalizedEmail,
          normalizedPhone: customers.normalizedPhone,
          searchName: customers.searchName,
          nationalityCode: customers.nationalityCode,
          identityType: customers.identityType,
          identityCiphertext: customers.identityCiphertext,
          identityHash: customers.identityHash,
          archivedAt: customers.archivedAt,
          version: customers.version,
          createdAt: customers.createdAt,
          updatedAt: customers.updatedAt,
        }).from(customerProperties)
          .innerJoin(customers, eq(customers.id, customerProperties.customerId))
          .where(and(
            eq(customerProperties.propertyId, input.propertyId),
            eq(customers.id, input.primaryGuest.customerId),
          )).limit(1);
        if (!customer) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Seçilen misafir bu tesiste bulunamadı.");
        if (customer.archivedAt) throw new AppError(409, "CUSTOMER_ARCHIVED", "Arşivlenmiş misafirle rezervasyon oluşturulamaz.");
      } else {
        if (requestedNormalizedEmail) {
          await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerEmailLockKey(request.auth.tenantId, requestedNormalizedEmail)}, 0))`);
          const [duplicateEmail] = await tx.select({ id: customers.id }).from(customers).where(and(
            eq(customers.tenantId, request.auth.tenantId),
            eq(customers.normalizedEmail, requestedNormalizedEmail),
          )).limit(1);
          if (duplicateEmail) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu e-posta adresiyle kayıtlı misafir zaten var. Kayıtlı misafirlerden seçim yaparak devam edin.");
        }
        if (requestedIdentityHash) {
          const identityType = input.primaryGuest.identityType ?? "national_id";
          // The transaction-level lock prevents concurrent requests from creating the same identity twice.
          await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerIdentityLockKey(request.auth.tenantId, identityType, requestedIdentityHash)}, 0))`);
          const [duplicate] = await tx.select({ id: customers.id }).from(customers).where(and(
            eq(customers.tenantId, request.auth.tenantId),
            eq(customers.identityType, identityType),
            eq(customers.identityHash, requestedIdentityHash),
          )).limit(1);
          if (duplicate) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu kimlik bilgisiyle kayıtlı misafir zaten var. Mevcut misafiri seçerek devam edin.");
        }
        [customer] = await tx.insert(customers).values({
          tenantId: request.auth.tenantId,
          firstName: input.primaryGuest.firstName,
          lastName: input.primaryGuest.lastName,
          email: input.primaryGuest.email,
          phone: input.primaryGuest.phone,
          normalizedEmail: requestedNormalizedEmail,
          normalizedPhone: normalizeCustomerPhone(input.primaryGuest.phone),
          searchName: normalizeCustomerName(input.primaryGuest.firstName, input.primaryGuest.lastName),
          nationalityCode: input.primaryGuest.nationalityCode,
          identityType: input.primaryGuest.identityNumber ? input.primaryGuest.identityType ?? "national_id" : input.primaryGuest.identityType,
          identityCiphertext: requestedIdentityCiphertext,
          identityHash: requestedIdentityHash,
        }).returning();
        if (!customer) throw new AppError(500, "INTERNAL_ERROR", "Misafir kaydı oluşturulamadı.");
        await tx.insert(customerProperties).values({ tenantId: request.auth.tenantId, propertyId: input.propertyId, customerId: customer.id });
      }

      const roomDefaults = new Map(ownedRooms.map((room) => [room.id, room.defaultNightlyRateMinor]));
      const roomTypeIds = [...new Set(ownedRooms.map((room) => room.roomTypeId))];
      const seasonalRateRows = roomTypeIds.length > 0 ? await tx.select({
        id: seasonalRates.id,
        roomTypeId: seasonalRates.roomTypeId,
        startsOn: seasonalRates.startsOn,
        endsOn: seasonalRates.endsOn,
        weekdayNightlyRateMinor: seasonalRates.weekdayNightlyRateMinor,
        weekendNightlyRateMinor: seasonalRates.weekendNightlyRateMinor,
      }).from(seasonalRates).where(and(
        inArray(seasonalRates.roomTypeId, roomTypeIds),
        or(...input.rooms.map((room) => and(lt(seasonalRates.startsOn, room.checkOut), gt(seasonalRates.endsOn, room.checkIn)))),
      )) : [];
      const seasonalRatesByRoomType = new Map<string, typeof seasonalRateRows>();
      seasonalRateRows.forEach((rate) => seasonalRatesByRoomType.set(rate.roomTypeId, [...(seasonalRatesByRoomType.get(rate.roomTypeId) ?? []), rate]));
      const insertedRooms = await tx.insert(bookingRooms).values(input.rooms.map((room) => {
        const ownedRoom = ownedRooms.find((item) => item.id === room.roomId);
        const suggestion = ownedRoom ? quoteSeasonalRate({
          from: room.checkIn,
          to: room.checkOut,
          defaultNightlyRateMinor: ownedRoom.defaultNightlyRateMinor,
          seasonalRates: seasonalRatesByRoomType.get(ownedRoom.roomTypeId) ?? [],
        }) : undefined;
        const pricing = resolveBookingRoomPricing({
          nightlyRateMinor: room.nightlyRateMinor,
          currentDefaultRateMinor: roomDefaults.get(room.roomId) ?? 0n,
          ...(suggestion ? { suggestedRateMinor: suggestion.nightlyRateMinor, suggestedRateSource: suggestion.rateSource } : {}),
        });
        return {
          tenantId: request.auth.tenantId,
          propertyId: input.propertyId,
          bookingId: booking.id,
          roomId: room.roomId,
          checkIn: room.checkIn,
          checkOut: room.checkOut,
          nightlyRateMinor: room.nightlyRateMinor,
          ...pricing,
          occupancyStatus: "confirmed" as const,
        };
      })).returning();

      await tx.insert(bookingGuests).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        bookingId: booking.id,
        roomId: input.primaryGuest.roomId,
        customerId: customer.id,
        isPrimary: true,
        occupancyType: "adult",
        firstName: input.primaryGuest.firstName,
        lastName: input.primaryGuest.lastName,
        email: input.primaryGuest.email,
        phone: input.primaryGuest.phone,
        nationalityCode: input.primaryGuest.nationalityCode,
        identityType: requestedIdentityCiphertext ? input.primaryGuest.identityType ?? "national_id" : customer.identityType,
        identityCiphertext: requestedIdentityCiphertext ?? customer.identityCiphertext,
        identityHash: requestedIdentityHash ?? customer.identityHash,
      });

      const linkedCustomerIds = new Set([customer.id]);
      for (const guest of input.additionalGuests) {
        const guestNormalizedEmail = normalizeCustomerEmail(guest.email);
        const guestIdentityHash = guest.identityNumber
          ? hashSensitiveValue(guest.identityNumber, app.config.PII_ENCRYPTION_KEY)
          : null;
        const guestIdentityCiphertext = guest.identityNumber
          ? encryptSensitiveValue(guest.identityNumber, app.config.PII_ENCRYPTION_KEY)
          : null;
        let guestCustomer: typeof customers.$inferSelect | undefined;

        if (guest.customerId) {
          const [existingGuestCustomer] = await tx.select().from(customers)
            .innerJoin(customerProperties, and(
              eq(customerProperties.customerId, customers.id),
              eq(customerProperties.propertyId, input.propertyId),
            ))
            .where(eq(customers.id, guest.customerId)).limit(1);
          guestCustomer = existingGuestCustomer?.customers;
          if (!guestCustomer) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Eklenen konaklayan bu tesiste bulunamadı.");
          if (guestCustomer.archivedAt) throw new AppError(409, "CUSTOMER_ARCHIVED", "Arşivlenmiş bir misafir konaklayan olarak eklenemez.");
        } else {
          if (guestNormalizedEmail) {
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerEmailLockKey(request.auth.tenantId, guestNormalizedEmail)}, 0))`);
            const [duplicateEmail] = await tx.select({ id: customers.id }).from(customers).where(and(
              eq(customers.tenantId, request.auth.tenantId),
              eq(customers.normalizedEmail, guestNormalizedEmail),
            )).limit(1);
            if (duplicateEmail) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Ek konaklayanın e-posta adresi kayıtlı bir misafire ait. Kayıtlı misafirlerden seçim yaparak devam edin.");
          }
          if (guestIdentityHash) {
            const identityType = guest.identityType ?? "national_id";
            // Identity locks also cover additional guests created in the same reservation.
            await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerIdentityLockKey(request.auth.tenantId, identityType, guestIdentityHash)}, 0))`);
            const [duplicate] = await tx.select({ id: customers.id }).from(customers).where(and(
              eq(customers.tenantId, request.auth.tenantId),
              eq(customers.identityType, identityType),
              eq(customers.identityHash, guestIdentityHash),
            )).limit(1);
            if (duplicate) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Ek konaklayanın kimlik bilgisi kayıtlı bir misafire ait. Kayıtlı misafiri seçerek devam edin.");
          }
          [guestCustomer] = await tx.insert(customers).values({
            tenantId: request.auth.tenantId,
            firstName: guest.firstName,
            lastName: guest.lastName,
            email: guest.email,
            phone: guest.phone,
            normalizedEmail: guestNormalizedEmail,
            normalizedPhone: normalizeCustomerPhone(guest.phone),
            searchName: normalizeCustomerName(guest.firstName, guest.lastName),
            nationalityCode: guest.nationalityCode,
            identityType: guest.identityNumber ? guest.identityType ?? "national_id" : guest.identityType,
            identityCiphertext: guestIdentityCiphertext,
            identityHash: guestIdentityHash,
          }).returning();
          if (!guestCustomer) throw new AppError(500, "INTERNAL_ERROR", "Ek konaklayan misafir kaydı oluşturulamadı.");
          await tx.insert(customerProperties).values({ tenantId: request.auth.tenantId, propertyId: input.propertyId, customerId: guestCustomer.id });
        }

        if (linkedCustomerIds.has(guestCustomer.id)) {
          throw new AppError(400, "VALIDATION_ERROR", "Aynı misafir bir rezervasyona birden fazla kez eklenemez.");
        }
        linkedCustomerIds.add(guestCustomer.id);
        await tx.insert(bookingGuests).values({
          tenantId: request.auth.tenantId,
          propertyId: input.propertyId,
          bookingId: booking.id,
          roomId: guest.roomId,
          customerId: guestCustomer.id,
          isPrimary: false,
          occupancyType: guest.occupancyType,
          firstName: guest.firstName,
          lastName: guest.lastName,
          email: guest.email,
          phone: guest.phone,
          nationalityCode: guest.nationalityCode,
          identityType: guestIdentityCiphertext ? guest.identityType ?? "national_id" : guestCustomer.identityType,
          identityCiphertext: guestIdentityCiphertext ?? guestCustomer.identityCiphertext,
          identityHash: guestIdentityHash ?? guestCustomer.identityHash,
        });
      }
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
        metadata: { confirmationCode, existingCustomerUsed: Boolean(input.primaryGuest.customerId) },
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
        rooms: insertedRooms.map((room) => ({
          ...room,
          nightlyRateMinor: room.nightlyRateMinor.toString(),
          baseNightlyRateMinor: room.baseNightlyRateMinor.toString(),
        })),
        primaryGuest: { id: customer.id, firstName: input.primaryGuest.firstName, lastName: input.primaryGuest.lastName },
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
          baseNightlyRateMinor: bookingRooms.baseNightlyRateMinor,
          rateSource: bookingRooms.rateSource,
        }).from(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
        const requestedRoomIds = input.rooms.map((room) => room.roomId);
        const ownedRooms = await tx.select({
          id: rooms.id,
          roomTypeId: roomTypes.id,
          defaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
        }).from(rooms).innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId)).where(and(
          eq(rooms.propertyId, current.propertyId),
          inArray(rooms.id, requestedRoomIds),
          eq(rooms.isActive, true),
        ));
        if (new Set(ownedRooms.map((room) => room.id)).size !== new Set(requestedRoomIds).size) {
          throw new AppError(400, "VALIDATION_ERROR", "Seçilen odalardan biri bu tesise ait veya aktif değil.");
        }
        const roomDefaults = new Map(ownedRooms.map((room) => [room.id, room.defaultNightlyRateMinor]));
        const roomTypeIds = [...new Set(ownedRooms.map((room) => room.roomTypeId))];
        const seasonalRateRows = roomTypeIds.length > 0 ? await tx.select({
          id: seasonalRates.id,
          roomTypeId: seasonalRates.roomTypeId,
          startsOn: seasonalRates.startsOn,
          endsOn: seasonalRates.endsOn,
          weekdayNightlyRateMinor: seasonalRates.weekdayNightlyRateMinor,
          weekendNightlyRateMinor: seasonalRates.weekendNightlyRateMinor,
        }).from(seasonalRates).where(and(
          inArray(seasonalRates.roomTypeId, roomTypeIds),
          or(...input.rooms.map((room) => and(lt(seasonalRates.startsOn, room.checkOut), gt(seasonalRates.endsOn, room.checkIn)))),
        )) : [];
        const seasonalRatesByRoomType = new Map<string, typeof seasonalRateRows>();
        seasonalRateRows.forEach((rate) => seasonalRatesByRoomType.set(rate.roomTypeId, [...(seasonalRatesByRoomType.get(rate.roomTypeId) ?? []), rate]));
        const updatedRoomPricing = new Map(input.rooms.map((room) => {
          const previous = previousRooms.find((item) => item.roomId === room.roomId);
          const ownedRoom = ownedRooms.find((item) => item.id === room.roomId);
          const suggestion = ownedRoom ? quoteSeasonalRate({
            from: room.checkIn,
            to: room.checkOut,
            defaultNightlyRateMinor: ownedRoom.defaultNightlyRateMinor,
            seasonalRates: seasonalRatesByRoomType.get(ownedRoom.roomTypeId) ?? [],
          }) : undefined;
          return [room.roomId, resolveBookingRoomPricing({
            nightlyRateMinor: room.nightlyRateMinor,
            currentDefaultRateMinor: roomDefaults.get(room.roomId) ?? 0n,
            ...(previous ? { previous } : {}),
            ...(suggestion ? { suggestedRateMinor: suggestion.nightlyRateMinor, suggestedRateSource: suggestion.rateSource } : {}),
          })] as const;
        }));
        roomChangeMetadata = {
          previousRooms: previousRooms.map((room) => ({
            ...room,
            nightlyRateMinor: room.nightlyRateMinor.toString(),
            baseNightlyRateMinor: room.baseNightlyRateMinor.toString(),
          })),
          updatedRooms: input.rooms.map((room) => {
            const pricing = updatedRoomPricing.get(room.roomId);
            return {
              ...room,
              nightlyRateMinor: room.nightlyRateMinor.toString(),
              baseNightlyRateMinor: pricing?.baseNightlyRateMinor.toString(),
              rateSource: pricing?.rateSource,
            };
          }),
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
        const previousRoomIds = new Set(previousRooms.map((room) => room.roomId));
        const removedRoomIds = previousRooms.filter((room) => !requestedRoomIds.includes(room.roomId)).map((room) => room.roomId);
        for (const room of input.rooms) {
          const pricing = updatedRoomPricing.get(room.roomId);
          if (!pricing) throw new AppError(500, "INTERNAL_ERROR", "Oda fiyat bilgisi hazırlanamadı.");
          if (previousRoomIds.has(room.roomId)) {
            await tx.update(bookingRooms).set({
              checkIn: room.checkIn,
              checkOut: room.checkOut,
              nightlyRateMinor: room.nightlyRateMinor,
              ...pricing,
              updatedAt: new Date(),
            }).where(and(eq(bookingRooms.bookingId, bookingId), eq(bookingRooms.roomId, room.roomId)));
          } else {
            await tx.insert(bookingRooms).values({
              tenantId: request.auth.tenantId,
              propertyId: current.propertyId,
              bookingId,
              roomId: room.roomId,
              checkIn: room.checkIn,
              checkOut: room.checkOut,
              nightlyRateMinor: room.nightlyRateMinor,
              ...pricing,
              occupancyStatus: current.status,
            });
          }
        }
        if (removedRoomIds.length > 0) {
          const replacementRoomId = requestedRoomIds.find((roomId) => !previousRoomIds.has(roomId)) ?? requestedRoomIds[0];
          if (!replacementRoomId) throw new AppError(400, "VALIDATION_ERROR", "Konaklayanların taşınacağı oda bulunamadı.");
          // The current editor changes stay rooms as one operation; guests assigned to a removed room follow the replacement room.
          await tx.update(bookingGuests).set({ roomId: replacementRoomId, updatedAt: new Date() }).where(and(
            eq(bookingGuests.bookingId, bookingId),
            inArray(bookingGuests.roomId, removedRoomIds),
          ));
          await tx.delete(bookingRooms).where(and(
            eq(bookingRooms.bookingId, bookingId),
            inArray(bookingRooms.roomId, removedRoomIds),
          ));
        }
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
        const [primaryGuest] = await tx.select({
          customerId: bookingGuests.customerId,
          identityType: bookingGuests.identityType,
          identityCiphertext: bookingGuests.identityCiphertext,
          identityHash: bookingGuests.identityHash,
        }).from(bookingGuests).where(and(
          eq(bookingGuests.bookingId, bookingId),
          eq(bookingGuests.isPrimary, true),
        )).limit(1);
        if (!primaryGuest) throw new AppError(404, "NOT_FOUND", "Rezervasyonun birincil misafiri bulunamadı.");

        await tx.update(bookingGuests).set({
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
            : primaryGuest.identityHash,
          updatedAt: new Date(),
        }).where(and(eq(bookingGuests.bookingId, bookingId), eq(bookingGuests.customerId, primaryGuest.customerId)));
      }

      if (input.guests) {
        for (const guest of input.guests) {
          const [currentGuest] = await tx.select({
            id: bookingGuests.id,
            identityHash: bookingGuests.identityHash,
          }).from(bookingGuests).where(and(
            eq(bookingGuests.id, guest.id),
            eq(bookingGuests.bookingId, bookingId),
            eq(bookingGuests.isPrimary, false),
          )).limit(1);
          if (!currentGuest) throw new AppError(404, "NOT_FOUND", "Düzenlenecek konaklayan bu rezervasyonda bulunamadı.");

          const nextIdentityHash = guest.identityNumber
            ? hashSensitiveValue(guest.identityNumber, app.config.PII_ENCRYPTION_KEY)
            : currentGuest.identityHash;
          if (guest.identityNumber && nextIdentityHash) {
            const [duplicateIdentity] = await tx.select({ id: bookingGuests.id }).from(bookingGuests).where(and(
              eq(bookingGuests.bookingId, bookingId),
              eq(bookingGuests.identityHash, nextIdentityHash),
              sql`${bookingGuests.id} <> ${guest.id}`,
            )).limit(1);
            if (duplicateIdentity) throw new AppError(409, "CONFLICT", "Aynı kimlik veya pasaport numarası rezervasyonda başka bir konaklayana ait.");
          }

          await tx.update(bookingGuests).set({
            firstName: guest.firstName,
            lastName: guest.lastName,
            email: guest.email,
            phone: guest.phone,
            identityType: guest.identityNumber ? guest.identityType ?? "national_id" : undefined,
            identityCiphertext: guest.identityNumber
              ? encryptSensitiveValue(guest.identityNumber, app.config.PII_ENCRYPTION_KEY)
              : undefined,
            identityHash: nextIdentityHash,
            updatedAt: new Date(),
          }).where(eq(bookingGuests.id, guest.id));
        }
      }

      const nextNotes = input.notes === undefined ? current.notes : input.notes;
      const nextIsImportantNote = input.isImportantNote ?? current.isImportantNote;
      if (nextIsImportantNote && !nextNotes) {
        throw new AppError(400, "VALIDATION_ERROR", "Önemli olarak işaretlemek için resepsiyon notu girilmelidir.");
      }
      const [row] = await tx.update(bookings).set({
        notes: nextNotes,
        isImportantNote: nextIsImportantNote,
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
        metadata: input.primaryGuest || input.guests
          ? { ...roomChangeMetadata, guestDetailsChanged: true }
          : roomChangeMetadata,
      });
      return row;
    });
    return sendData(request, updated);
  });

  app.post("/bookings/:bookingId/extend", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = extendBookingStaySchema.parse(request.body);
    const bookingId = uuidSchema.parse((request.params as { bookingId: string }).bookingId);
    const idempotencyKey = requireIdempotencyKey(request);
    const hash = createRequestHash({ bookingId, action: "extend", ...input });
    const idempotencyId = randomUUID();

    const result = await withTenant(app.db, request.auth, async (tx) => {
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
      )).for("update").limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if (current.version !== input.version) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
      if (current.status !== "checked_in") {
        throw new AppError(409, "CONFLICT", "Konaklama yalnızca check-in yapılmış rezervasyonlarda uzatılabilir.");
      }

      const requestedRoomIds = input.rooms.map((room) => room.bookingRoomId);
      const assignedRooms = await tx.select({
        id: bookingRooms.id,
        roomId: bookingRooms.roomId,
        roomName: rooms.name,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
      }).from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId)).where(and(
        eq(bookingRooms.bookingId, bookingId),
        eq(bookingRooms.propertyId, current.propertyId),
        eq(bookingRooms.occupancyStatus, "checked_in"),
        inArray(bookingRooms.id, requestedRoomIds),
      ));
      if (assignedRooms.length !== requestedRoomIds.length) {
        throw new AppError(400, "VALIDATION_ERROR", "Uzatılacak odalardan biri bu rezervasyona ait değil.");
      }

      const extensions = input.rooms.map((requestedRoom) => {
        const assignedRoom = assignedRooms.find((room) => room.id === requestedRoom.bookingRoomId);
        if (!assignedRoom) throw new AppError(400, "VALIDATION_ERROR", "Uzatılacak oda rezervasyonda bulunamadı.");
        if (requestedRoom.checkOut <= assignedRoom.checkOut) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için yeni çıkış tarihi mevcut çıkış tarihinden sonra olmalıdır.`);
        }
        if (assignedRoom.nightlyRateMinor > 0n && requestedRoom.nightlyRateMinor !== undefined) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için kayıtlı gecelik fiyat uzatma sırasında değiştirilemez.`);
        }
        if (assignedRoom.nightlyRateMinor === 0n && requestedRoom.nightlyRateMinor === undefined) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için ek gecelik fiyat girilmelidir.`);
        }
        const extensionNightlyRateMinor = assignedRoom.nightlyRateMinor === 0n
          ? requestedRoom.nightlyRateMinor ?? 0n
          : assignedRoom.nightlyRateMinor;
        if (extensionNightlyRateMinor === 0n && !requestedRoom.confirmZeroRate) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için ücretsiz uzatma ayrıca onaylanmalıdır.`);
        }
        const addedNightCount = calculateNights(assignedRoom.checkOut, requestedRoom.checkOut);
        return {
          ...assignedRoom,
          previousCheckOut: assignedRoom.checkOut,
          checkOut: requestedRoom.checkOut,
          extensionNightlyRateMinor,
          addedNightCount,
          addedChargeMinor: extensionNightlyRateMinor * BigInt(addedNightCount),
        };
      });
      for (const roomId of [...new Set(extensions.map((room) => room.roomId))].sort()) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${roomId}:inventory`}, 0))`);
      }

      const bookingConflicts = await tx.selectDistinct({ roomId: bookingRooms.roomId }).from(bookingRooms).where(and(
        inArray(bookingRooms.occupancyStatus, activeStatuses),
        or(...extensions.map((room) => and(
          eq(bookingRooms.roomId, room.roomId),
          lt(bookingRooms.checkIn, room.checkOut),
          gt(bookingRooms.checkOut, room.previousCheckOut),
        ))),
      ));
      const outOfServiceConflicts = await tx.selectDistinct({ roomId: roomOutOfService.roomId }).from(roomOutOfService).where(
        and(
          isNull(roomOutOfService.cancelledAt),
          or(...extensions.map((room) => and(
            eq(roomOutOfService.roomId, room.roomId),
            lt(roomOutOfService.startsOn, room.checkOut),
            gt(roomOutOfService.endsOn, room.previousCheckOut),
          ))),
        ),
      );
      const unavailableRoomIds = new Set([
        ...bookingConflicts.map((conflict) => conflict.roomId),
        ...outOfServiceConflicts.map((conflict) => conflict.roomId),
      ]);
      if (unavailableRoomIds.size > 0) {
        const unavailableRoomNames = extensions
          .filter((room) => unavailableRoomIds.has(room.roomId))
          .map((room) => `Oda ${room.roomName}`)
          .join(", ");
        // The database exclusion constraint remains the final guard against concurrent reservations.
        throw new AppError(409, "CONFLICT", `${unavailableRoomNames} uzatılmak istenen tarihlerde müsait değil.`);
      }

      const [folio] = await tx.select().from(folios).where(eq(folios.bookingId, bookingId)).for("update").limit(1);
      if (!folio || folio.isClosed) throw new AppError(409, "CONFLICT", "Kapalı veya bulunamayan folyo için konaklama uzatılamaz.");

      for (const extension of extensions) {
        await tx.update(bookingRooms).set({
          checkOut: extension.checkOut,
          updatedAt: new Date(),
        }).where(eq(bookingRooms.id, extension.id));
      }
      const addedCharges = extensions.map((room) => ({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        folioId: folio.id,
        type: "room_charge" as const,
        amountMinor: room.addedChargeMinor,
        description: `${room.previousCheckOut} – ${room.checkOut} konaklama uzatma ücreti`,
        category: "room",
        createdBy: request.auth.userId,
      })).filter((entry) => entry.amountMinor > 0n);
      if (addedCharges.length > 0) await tx.insert(folioEntries).values(addedCharges);

      const [updatedBooking] = await tx.update(bookings).set({
        version: current.version + 1,
        updatedAt: new Date(),
      }).where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
      if (!updatedBooking) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");

      const response = {
        id: updatedBooking.id,
        status: updatedBooking.status,
        version: updatedBooking.version,
        addedChargeMinor: extensions.reduce((total, room) => total + room.addedChargeMinor, 0n).toString(),
        rooms: extensions.map((room) => ({
          bookingRoomId: room.id,
          roomId: room.roomId,
          roomName: room.roomName,
          previousCheckOut: room.previousCheckOut,
          checkOut: room.checkOut,
          nightlyRateMinor: room.extensionNightlyRateMinor.toString(),
          addedNightCount: room.addedNightCount,
          addedChargeMinor: room.addedChargeMinor.toString(),
        })),
      };
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        actorUserId: request.auth.userId,
        action: "booking.stay_extended",
        entityType: "booking",
        entityId: bookingId,
        metadata: { rooms: response.rooms, addedChargeMinor: response.addedChargeMinor },
      });
      await tx.insert(outboxEvents).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        topic: "booking.stay_extended",
        aggregateId: bookingId,
        payload: response,
      });
      await tx.update(idempotencyKeys).set({ responseStatus: 200, responseBody: response }).where(eq(idempotencyKeys.id, idempotencyId));
      return response;
    });
    return sendData(request, result);
  });

  app.post("/bookings/:bookingId/shorten", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = shortenBookingStaySchema.parse(request.body);
    const bookingId = uuidSchema.parse((request.params as { bookingId: string }).bookingId);
    const idempotencyKey = requireIdempotencyKey(request);
    const hash = createRequestHash({ bookingId, action: "shorten", ...input });
    const idempotencyId = randomUUID();

    const result = await withTenant(app.db, request.auth, async (tx) => {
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
      )).for("update").limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if (current.version !== input.version) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
      if (current.status !== "checked_in") {
        throw new AppError(409, "CONFLICT", "Konaklama yalnızca check-in yapılmış rezervasyonlarda kısaltılabilir.");
      }

      const [property] = await tx.select({
        timezone: properties.timezone,
        businessDayCutoff: properties.businessDayCutoff,
      }).from(properties).where(eq(properties.id, current.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);

      const requestedRoomIds = input.rooms.map((room) => room.bookingRoomId);
      const assignedRooms = await tx.select({
        id: bookingRooms.id,
        roomId: bookingRooms.roomId,
        roomName: rooms.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
      }).from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId)).where(and(
        eq(bookingRooms.bookingId, bookingId),
        eq(bookingRooms.propertyId, current.propertyId),
        eq(bookingRooms.occupancyStatus, "checked_in"),
        inArray(bookingRooms.id, requestedRoomIds),
      ));
      if (assignedRooms.length !== requestedRoomIds.length) {
        throw new AppError(400, "VALIDATION_ERROR", "Kısaltılacak odalardan biri bu rezervasyonun aktif odası değil.");
      }

      const shortenedRooms = input.rooms.map((requestedRoom) => {
        const assignedRoom = assignedRooms.find((room) => room.id === requestedRoom.bookingRoomId);
        if (!assignedRoom) throw new AppError(400, "VALIDATION_ERROR", "Kısaltılacak oda rezervasyonda bulunamadı.");
        if (requestedRoom.checkOut >= assignedRoom.checkOut) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için yeni çıkış tarihi mevcut çıkış tarihinden önce olmalıdır.`);
        }
        if (requestedRoom.checkOut <= businessDate || requestedRoom.checkOut <= assignedRoom.checkIn) {
          throw new AppError(400, "VALIDATION_ERROR", `Oda ${assignedRoom.roomName} için yeni çıkış tarihi işletme gününden sonra olmalıdır. Bugünkü ayrılış için check-out işlemini kullanın.`);
        }
        const removedNightCount = calculateNights(requestedRoom.checkOut, assignedRoom.checkOut);
        return {
          ...assignedRoom,
          previousCheckOut: assignedRoom.checkOut,
          checkOut: requestedRoom.checkOut,
          removedNightCount,
          removedChargeMinor: assignedRoom.nightlyRateMinor * BigInt(removedNightCount),
        };
      });
      const totalRemovedChargeMinor = shortenedRooms.reduce((total, room) => total + room.removedChargeMinor, 0n);
      if (input.folioAdjustment === "remove_unused_nights" && totalRemovedChargeMinor === 0n) {
        throw new AppError(400, "VALIDATION_ERROR", "Seçilen odalarda folyodan düşülebilecek kayıtlı oda ücreti bulunmuyor.");
      }

      const [folio] = await tx.select().from(folios).where(eq(folios.bookingId, bookingId)).for("update").limit(1);
      if (!folio || folio.isClosed) throw new AppError(409, "CONFLICT", "Kapalı veya bulunamayan folyo için konaklama kısaltılamaz.");

      for (const room of shortenedRooms) {
        await tx.update(bookingRooms).set({ checkOut: room.checkOut, updatedAt: new Date() }).where(eq(bookingRooms.id, room.id));
      }
      if (input.folioAdjustment === "remove_unused_nights") {
        const adjustments = shortenedRooms.map((room) => ({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          folioId: folio.id,
          type: "discount" as const,
          amountMinor: room.removedChargeMinor,
          description: `${room.checkOut} – ${room.previousCheckOut} kullanılmayan gece indirimi`,
          category: "room",
          createdBy: request.auth.userId,
        })).filter((entry) => entry.amountMinor > 0n);
        if (adjustments.length > 0) await tx.insert(folioEntries).values(adjustments);
      }

      const [updatedBooking] = await tx.update(bookings).set({
        version: current.version + 1,
        updatedAt: new Date(),
      }).where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
      if (!updatedBooking) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");

      const removedChargeMinor = totalRemovedChargeMinor.toString();
      const response = {
        id: updatedBooking.id,
        status: updatedBooking.status,
        version: updatedBooking.version,
        folioAdjustment: input.folioAdjustment,
        removedChargeMinor,
        rooms: shortenedRooms.map((room) => ({
          bookingRoomId: room.id,
          roomId: room.roomId,
          roomName: room.roomName,
          previousCheckOut: room.previousCheckOut,
          checkOut: room.checkOut,
          removedNightCount: room.removedNightCount,
          removedChargeMinor: room.removedChargeMinor.toString(),
        })),
      };
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        actorUserId: request.auth.userId,
        action: "booking.stay_shortened",
        entityType: "booking",
        entityId: bookingId,
        metadata: response,
      });
      await tx.insert(outboxEvents).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        topic: "booking.stay_shortened",
        aggregateId: bookingId,
        payload: response,
      });
      await tx.update(idempotencyKeys).set({ responseStatus: 200, responseBody: response }).where(eq(idempotencyKeys.id, idempotencyId));
      return response;
    });
    return sendData(request, result);
  });

  app.post("/bookings/:bookingId/move-room", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = moveBookingRoomSchema.parse(request.body);
    const bookingId = uuidSchema.parse((request.params as { bookingId: string }).bookingId);
    const idempotencyKey = requireIdempotencyKey(request);
    const hash = createRequestHash({ bookingId, action: "move-room", ...input });
    const idempotencyId = randomUUID();

    const result = await withTenant(app.db, request.auth, async (tx) => {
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
      )).for("update").limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if (current.version !== input.version) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
      if (current.status !== "checked_in") throw new AppError(409, "CONFLICT", "Oda değişikliği yalnızca check-in yapılmış rezervasyonlarda yapılabilir.");

      const [property] = await tx.select({
        timezone: properties.timezone,
        businessDayCutoff: properties.businessDayCutoff,
      }).from(properties).where(eq(properties.id, current.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);

      const [sourceRoom] = await tx.select({
        id: bookingRooms.id,
        roomId: bookingRooms.roomId,
        roomName: rooms.name,
        roomTypeId: roomTypes.id,
        roomTypeName: roomTypes.name,
        roomTypeDefaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        nightlyRateMinor: bookingRooms.nightlyRateMinor,
        baseNightlyRateMinor: bookingRooms.baseNightlyRateMinor,
        rateSource: bookingRooms.rateSource,
      }).from(bookingRooms)
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
        .where(and(
          eq(bookingRooms.id, input.bookingRoomId),
          eq(bookingRooms.bookingId, bookingId),
          eq(bookingRooms.occupancyStatus, "checked_in"),
        )).limit(1);
      if (!sourceRoom) throw new AppError(404, "NOT_FOUND", "Değiştirilecek aktif oda bu rezervasyonda bulunamadı.");
      if (sourceRoom.roomId === input.targetRoomId) throw new AppError(400, "VALIDATION_ERROR", "Yeni oda mevcut odadan farklı olmalıdır.");
      if (sourceRoom.checkOut <= businessDate) {
        throw new AppError(409, "CONFLICT", "Planlanan çıkış tarihi geçtiği için önce konaklama süresi uzatılmalıdır.");
      }

      const [targetRoom] = await tx.select({
        id: rooms.id,
        name: rooms.name,
        roomTypeId: roomTypes.id,
        roomTypeName: roomTypes.name,
        roomTypeDefaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
        capacityAdults: roomTypes.capacityAdults,
        capacityChildren: roomTypes.capacityChildren,
        housekeepingStatus: roomHousekeeping.status,
      }).from(rooms)
        .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
        .innerJoin(roomHousekeeping, eq(roomHousekeeping.roomId, rooms.id))
        .where(and(
          eq(rooms.id, input.targetRoomId),
          eq(rooms.propertyId, current.propertyId),
          eq(rooms.isActive, true),
        )).limit(1);
      if (!targetRoom) throw new AppError(400, "VALIDATION_ERROR", "Seçilen yeni oda bu tesise ait veya aktif değil.");
      const isHigherRoomType = targetRoom.roomTypeId !== sourceRoom.roomTypeId
        && targetRoom.roomTypeDefaultNightlyRateMinor > sourceRoom.roomTypeDefaultNightlyRateMinor;
      if (input.reason === "complimentary_upgrade" && !isHigherRoomType) {
        throw new AppError(400, "VALIDATION_ERROR", "Ücretsiz upgrade yalnızca varsayılan fiyatı daha yüksek farklı bir oda tipine geçişte seçilebilir.");
      }
      if (targetRoom.housekeepingStatus !== "clean" && targetRoom.housekeepingStatus !== "inspected") {
        throw new AppError(409, "CONFLICT", `Oda ${targetRoom.name} henüz konaklama için hazır değil.`);
      }
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${targetRoom.id}:inventory`}, 0))`);

      const assignedGuests = await tx.select({ occupancyType: bookingGuests.occupancyType }).from(bookingGuests).where(and(
        eq(bookingGuests.bookingId, bookingId),
        eq(bookingGuests.roomId, sourceRoom.roomId),
      ));
      const adultCount = assignedGuests.filter((guest) => guest.occupancyType === "adult").length;
      const childCount = assignedGuests.filter((guest) => guest.occupancyType === "child").length;
      if (adultCount > targetRoom.capacityAdults || childCount > targetRoom.capacityChildren) {
        throw new AppError(409, "CONFLICT", `Oda ${targetRoom.name}, taşınacak ${adultCount} yetişkin ve ${childCount} çocuk için yeterli kapasiteye sahip değil.`);
      }

      const [bookingConflict] = await tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
        eq(bookingRooms.roomId, targetRoom.id),
        inArray(bookingRooms.occupancyStatus, activeStatuses),
        lt(bookingRooms.checkIn, sourceRoom.checkOut),
        gt(bookingRooms.checkOut, businessDate),
      )).limit(1);
      const [outOfServiceConflict] = await tx.select({ id: roomOutOfService.id }).from(roomOutOfService).where(and(
        eq(roomOutOfService.roomId, targetRoom.id),
        isNull(roomOutOfService.cancelledAt),
        lt(roomOutOfService.startsOn, sourceRoom.checkOut),
        gt(roomOutOfService.endsOn, businessDate),
      )).limit(1);
      if (bookingConflict || outOfServiceConflict) {
        throw new AppError(409, "CONFLICT", `Oda ${targetRoom.name}, kalan konaklama tarihinde müsait değil.`);
      }

      let activeBookingRoomId = sourceRoom.id;
      if (sourceRoom.checkIn === businessDate) {
        await tx.update(bookingRooms).set({ roomId: targetRoom.id, updatedAt: new Date() }).where(eq(bookingRooms.id, sourceRoom.id));
      } else {
        await tx.update(bookingRooms).set({
          checkOut: businessDate,
          occupancyStatus: "checked_out",
          updatedAt: new Date(),
        }).where(eq(bookingRooms.id, sourceRoom.id));
        const [newSegment] = await tx.insert(bookingRooms).values({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          bookingId,
          roomId: targetRoom.id,
          checkIn: businessDate,
          checkOut: sourceRoom.checkOut,
          nightlyRateMinor: sourceRoom.nightlyRateMinor,
          baseNightlyRateMinor: sourceRoom.baseNightlyRateMinor,
          rateSource: sourceRoom.rateSource,
          occupancyStatus: "checked_in",
        }).returning({ id: bookingRooms.id });
        if (!newSegment) throw new AppError(500, "INTERNAL_ERROR", "Yeni oda konaklama kaydı oluşturulamadı.");
        activeBookingRoomId = newSegment.id;
      }

      // Segments are half-open: the old room stops on the move's business day and the target starts on it.
      await tx.update(actualStaySegments).set({ endedOn: businessDate, updatedAt: new Date() }).where(and(
        eq(actualStaySegments.bookingRoomId, sourceRoom.id),
        isNull(actualStaySegments.endedOn),
      ));
      await tx.insert(actualStaySegments).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        bookingId,
        bookingRoomId: activeBookingRoomId,
        roomId: targetRoom.id,
        startedOn: businessDate,
      });
      const [targetActualStaySegment] = await tx.select({ id: actualStaySegments.id }).from(actualStaySegments).where(and(
        eq(actualStaySegments.bookingRoomId, activeBookingRoomId),
        eq(actualStaySegments.roomId, targetRoom.id),
        isNull(actualStaySegments.endedOn),
      )).orderBy(desc(actualStaySegments.startedOn)).limit(1);
      if (!targetActualStaySegment) throw new AppError(500, "INTERNAL_ERROR", "Yeni fiilî oda segmenti bulunamadı.");
      const movingGuests = await tx.select({ id: bookingGuests.id, customerId: bookingGuests.customerId, nationalityCode: bookingGuests.nationalityCode }).from(bookingGuests).where(and(
        eq(bookingGuests.bookingId, bookingId), eq(bookingGuests.roomId, sourceRoom.roomId),
      ));
      await tx.update(actualStayGuestSegments).set({ endedOn: businessDate, updatedAt: new Date() }).where(and(
        eq(actualStayGuestSegments.bookingId, bookingId), inArray(actualStayGuestSegments.bookingGuestId, movingGuests.map((guest) => guest.id)),
        isNull(actualStayGuestSegments.endedOn),
      ));
      await tx.insert(actualStayGuestSegments).values(movingGuests.map((guest) => ({
        tenantId: request.auth.tenantId, propertyId: current.propertyId, bookingId, bookingGuestId: guest.id,
        actualStaySegmentId: targetActualStaySegment.id, customerId: guest.customerId, nationalityCode: guest.nationalityCode, startedOn: businessDate,
      })));

      await tx.update(bookingGuests).set({ roomId: targetRoom.id, updatedAt: new Date() }).where(and(
        eq(bookingGuests.bookingId, bookingId),
        eq(bookingGuests.roomId, sourceRoom.roomId),
      ));
      const [sourceHousekeeping] = await tx.select({ status: roomHousekeeping.status }).from(roomHousekeeping)
        .where(eq(roomHousekeeping.roomId, sourceRoom.roomId)).limit(1);
      await tx.update(roomHousekeeping).set({
        status: "dirty",
        note: `Oda ${targetRoom.name} değişikliği sonrası`,
        changedBy: request.auth.userId,
        updatedAt: new Date(),
      }).where(eq(roomHousekeeping.roomId, sourceRoom.roomId));
      await tx.insert(housekeepingHistory).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        roomId: sourceRoom.roomId,
        fromStatus: sourceHousekeeping?.status,
        toStatus: "dirty",
        note: `Oda ${targetRoom.name} değişikliği sonrası`,
        changedBy: request.auth.userId,
      });

      const [updatedBooking] = await tx.update(bookings).set({
        version: current.version + 1,
        updatedAt: new Date(),
      }).where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
      if (!updatedBooking) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");

      const response = {
        id: updatedBooking.id,
        status: updatedBooking.status,
        version: updatedBooking.version,
        bookingRoomId: activeBookingRoomId,
        previousRoomId: sourceRoom.roomId,
        previousRoomName: sourceRoom.roomName,
        previousRoomTypeId: sourceRoom.roomTypeId,
        previousRoomTypeName: sourceRoom.roomTypeName,
        roomId: targetRoom.id,
        roomName: targetRoom.name,
        roomTypeId: targetRoom.roomTypeId,
        roomTypeName: targetRoom.roomTypeName,
        isComplimentaryUpgrade: input.reason === "complimentary_upgrade",
        movedOn: businessDate,
      };
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        actorUserId: request.auth.userId,
        action: "booking.room_moved",
        entityType: "booking",
        entityId: bookingId,
        metadata: { ...response, reason: input.reason, note: input.note },
      });
      await tx.insert(outboxEvents).values({
        tenantId: request.auth.tenantId,
        propertyId: current.propertyId,
        topic: "booking.room_moved",
        aggregateId: bookingId,
        payload: response,
      });
      await tx.update(idempotencyKeys).set({ responseStatus: 200, responseBody: response }).where(eq(idempotencyKeys.id, idempotencyId));
      return response;
    });
    return sendData(request, result);
  });

  const registerAction = (path: string, targetStatus: BookingStatus) => {
    app.post(path, async (request) => {
      requireRoles(request, ["owner", "manager", "reception"]);
      const cancellationInput = targetStatus === "cancelled" ? cancelBookingActionSchema.parse(request.body) : null;
      const noShowInput = targetStatus === "no_show" ? noShowBookingActionSchema.parse(request.body) : null;
      const input = cancellationInput ?? noShowInput ?? bookingActionSchema.parse(request.body);
      const bookingId = (request.params as { bookingId: string }).bookingId;
      const idempotencyKey = requireIdempotencyKey(request);
      const hash = createRequestHash({ bookingId, targetStatus, ...input });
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
        let actionFolioMetadata: Record<string, string | boolean | number> | undefined;

        if (targetStatus === "checked_in") {
          const stayingGuests = await tx.select({
            firstName: bookingGuests.firstName,
            lastName: bookingGuests.lastName,
            identityCiphertext: bookingGuests.identityCiphertext,
          }).from(bookingGuests).where(eq(bookingGuests.bookingId, bookingId));
          assertGuestIdentitiesComplete(stayingGuests);
        }

        const bookingRoomRows = await tx.select({ id: bookingRooms.id, roomId: bookingRooms.roomId, checkIn: bookingRooms.checkIn }).from(bookingRooms).where(eq(bookingRooms.bookingId, bookingId));
        const bookingRoomDates = bookingRoomRows.map(({ checkIn }) => ({ checkIn }));
        const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
          .from(properties).where(eq(properties.id, current.propertyId)).limit(1);
        if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
        assertBookingActionDate(targetStatus, bookingRoomDates, getBusinessDate(new Date(), property.timezone, property.businessDayCutoff));

        const [row] = await tx.update(bookings).set({
          status: targetStatus,
          version: current.version + 1,
          updatedAt: new Date(),
          ...(cancellationInput ? {
            cancellationReason: cancellationInput.cancellationReason,
            cancellationNote: cancellationInput.cancellationNote || null,
            cancelledAt: new Date(),
            cancelledBy: request.auth.userId,
          } : {}),
        })
          .where(and(eq(bookings.id, bookingId), eq(bookings.version, input.version))).returning();
        if (!row) throw new AppError(409, "VERSION_CONFLICT", "Rezervasyon başka bir kullanıcı tarafından güncellendi.");
        await tx.update(bookingRooms).set({ occupancyStatus: targetStatus, updatedAt: new Date() }).where(eq(bookingRooms.bookingId, bookingId));

        if (targetStatus === "checked_in") {
          const checkInDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
          await tx.insert(actualStaySegments).values(bookingRoomRows.map((room) => ({
            tenantId: request.auth.tenantId,
            propertyId: current.propertyId,
            bookingId,
            bookingRoomId: room.id,
            roomId: room.roomId,
            // Actual stay starts on the operating day of the check-in, not the planned arrival.
            startedOn: checkInDate,
          })));
          const guestRows = await tx.select({ id: bookingGuests.id, roomId: bookingGuests.roomId, customerId: bookingGuests.customerId, nationalityCode: bookingGuests.nationalityCode }).from(bookingGuests).where(eq(bookingGuests.bookingId, bookingId));
          const staySegments = await tx.select({ id: actualStaySegments.id, bookingRoomId: actualStaySegments.bookingRoomId }).from(actualStaySegments).where(and(eq(actualStaySegments.bookingId, bookingId), eq(actualStaySegments.startedOn, checkInDate)));
          await tx.insert(actualStayGuestSegments).values(guestRows.map((guest) => ({
            tenantId: request.auth.tenantId, propertyId: current.propertyId, bookingId, bookingGuestId: guest.id,
            actualStaySegmentId: staySegments.find((segment) => segment.bookingRoomId === bookingRoomRows.find((room) => room.roomId === guest.roomId)?.id)?.id ?? (() => { throw new AppError(500, "INTERNAL_ERROR", "Fiilî misafir segmenti odası bulunamadı."); })(),
            customerId: guest.customerId, nationalityCode: guest.nationalityCode, startedOn: checkInDate,
          })));
        }

        if (targetStatus === "checked_out") {
          await tx.update(actualStaySegments).set({
            endedOn: getBusinessDate(new Date(), property.timezone, property.businessDayCutoff),
            updatedAt: new Date(),
          }).where(and(
            eq(actualStaySegments.bookingId, bookingId),
            isNull(actualStaySegments.endedOn),
          ));
          await tx.update(actualStayGuestSegments).set({ endedOn: getBusinessDate(new Date(), property.timezone, property.businessDayCutoff), updatedAt: new Date() }).where(and(eq(actualStayGuestSegments.bookingId, bookingId), isNull(actualStayGuestSegments.endedOn)));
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
          const [checkoutFolio] = await tx.select().from(folios).where(eq(folios.bookingId, bookingId)).for("update").limit(1);
          if (!checkoutFolio) throw new AppError(404, "NOT_FOUND", "Rezervasyon folyosu bulunamadı.");
          const checkoutFolioEntries = await tx.select({
            type: folioEntries.type,
            amountMinor: folioEntries.amountMinor,
          }).from(folioEntries).where(eq(folioEntries.folioId, checkoutFolio.id));
          const checkoutFolioBalance = getFolioBalance(checkoutFolioEntries);
          const isFolioClosed = shouldCloseDepartedFolio(checkoutFolioEntries);
          await tx.update(folios).set({
            isClosed: isFolioClosed,
            updatedAt: new Date(),
          }).where(eq(folios.id, checkoutFolio.id));
          actionFolioMetadata = { folioBalanceMinor: checkoutFolioBalance.toString(), folioClosed: isFolioClosed };
        }

        if (targetStatus === "cancelled" || targetStatus === "no_show") {
          const [actionFolio] = await tx.select().from(folios).where(eq(folios.bookingId, bookingId)).for("update").limit(1);
          if (!actionFolio) throw new AppError(404, "NOT_FOUND", "Rezervasyon folyosu bulunamadı.");
          const actionFolioEntries = await tx.select().from(folioEntries).where(eq(folioEntries.folioId, actionFolio.id));
          const folioDisposition = cancellationInput?.folioDisposition ?? noShowInput?.folioDisposition;
          if (!folioDisposition) throw new AppError(400, "VALIDATION_ERROR", "Folyo işlemi seçimi zorunludur.");
          const disposition = getFolioDispositionSummary(actionFolioEntries, folioDisposition);
          if (disposition.activeRoomCharges.length > 0) {
            await tx.insert(folioEntries).values(disposition.activeRoomCharges.map((entry) => ({
              tenantId: request.auth.tenantId,
              propertyId: current.propertyId,
              folioId: actionFolio.id,
              type: "reversal" as const,
              amountMinor: entry.amountMinor,
              description: `${entry.description} iptali`,
              category: "room",
              reversesEntryId: entry.id,
              createdBy: request.auth.userId,
            })));
          }
          const resultingBalanceMinor = disposition.resultingBalanceMinor;
          const isFolioClosed = resultingBalanceMinor === 0n;
          await tx.update(folios).set({ isClosed: isFolioClosed, updatedAt: new Date() }).where(eq(folios.id, actionFolio.id));
          actionFolioMetadata = {
            folioDisposition,
            reversedRoomChargeCount: disposition.reversedCount,
            reversedRoomChargeAmountMinor: disposition.reversedAmountMinor.toString(),
            resultingBalanceMinor: resultingBalanceMinor.toString(),
            folioClosed: isFolioClosed,
          };
        }

        await tx.insert(auditLogs).values({
          tenantId: request.auth.tenantId,
          propertyId: current.propertyId,
          actorUserId: request.auth.userId,
          action: `booking.${targetStatus}`,
          entityType: "booking",
          entityId: bookingId,
          metadata: cancellationInput
            ? { cancellationReason: cancellationInput.cancellationReason, ...actionFolioMetadata }
            : actionFolioMetadata,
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

  registerAction("/bookings/:bookingId/check-in", "checked_in");
  registerAction("/bookings/:bookingId/check-out", "checked_out");
  registerAction("/bookings/:bookingId/cancel", "cancelled");
  registerAction("/bookings/:bookingId/no-show", "no_show");
};

export default bookingRoutes;
