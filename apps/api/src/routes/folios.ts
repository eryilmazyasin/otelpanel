import { createHash, randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";

import { addChargeSchema, addPaymentSchema, addRefundSchema, folioChargeCategorySchema, folioStatementSchema, getBusinessDate, paymentMethodSchema, reverseFolioEntrySchema, uuidSchema } from "@otelpanel/contracts";
import { auditLogs, bookingGuests, bookingRooms, bookings, folioEntries, folios, idempotencyKeys, properties, rooms, users, withTenant } from "@otelpanel/db";

import { getFolioBalance, getFolioStatementTotals, getRefundableFolioAmount, shouldCloseDepartedFolio } from "../domain/folio-balance.js";
import { getFolioEntryReversalState, getReversedFolioEntryIds } from "../domain/folio-reversal.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireRoles } from "../lib/permissions.js";

type EntryInput = {
  amountMinor: bigint;
  description: string;
  category?: string | undefined;
  method?: string | undefined;
  reference?: string | undefined;
};

const getIdempotencyKey = (request: FastifyRequest) => {
  const key = request.headers["idempotency-key"];
  if (typeof key !== "string" || key.length < 8 || key.length > 120) {
    throw new AppError(400, "VALIDATION_ERROR", "Finansal işlemlerde 8-120 karakterlik Idempotency-Key zorunludur.");
  }
  return key;
};

const folioRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/folios/:folioId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const folioId = (request.params as { folioId: string }).folioId;
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [folioResult] = await tx.select({ folio: folios, timezone: properties.timezone }).from(folios).innerJoin(properties, and(
        eq(properties.id, folios.propertyId),
        eq(properties.tenantId, folios.tenantId),
      )).where(and(
        eq(folios.id, folioId),
        eq(folios.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!folioResult) throw new AppError(404, "NOT_FOUND", "Folyo bulunamadı.");
      const { folio, timezone } = folioResult;
      const entryRows = await tx.select({ entry: folioEntries, createdByName: users.name }).from(folioEntries).innerJoin(
        users,
        eq(users.id, folioEntries.createdBy),
      ).where(eq(folioEntries.folioId, folioId)).orderBy(folioEntries.createdAt);
      const entries = entryRows.map(({ entry }) => entry);
      const balanceMinor = getFolioBalance(entries);
      const reversedEntryIds = getReversedFolioEntryIds(entries);
      return {
        ...folio,
        timezone,
        balanceMinor: balanceMinor.toString(),
        refundableMinor: getRefundableFolioAmount(entries).toString(),
        entries: entryRows.map(({ entry, createdByName }) => ({ ...entry, amountMinor: entry.amountMinor.toString(), createdByName, isReversed: reversedEntryIds.has(entry.id) })),
      };
    });
    return sendData(request, result);
  });

  app.get("/folios/:folioId/statement", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const folioId = uuidSchema.parse((request.params as { folioId: string }).folioId);
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [folioResult] = await tx.select({
        folio: folios,
        bookingStatus: bookings.status,
        confirmationCode: bookings.confirmationCode,
        propertyName: properties.name,
        timezone: properties.timezone,
      }).from(folios)
        .innerJoin(bookings, eq(bookings.id, folios.bookingId))
        .innerJoin(properties, eq(properties.id, folios.propertyId))
        .where(and(
          eq(folios.id, folioId),
          eq(folios.propertyId, request.auth.propertyId),
        )).limit(1);
      if (!folioResult) throw new AppError(404, "NOT_FOUND", "Folyo bulunamadı.");

      const primaryGuestRows = await tx.select({
        firstName: bookingGuests.firstName,
        lastName: bookingGuests.lastName,
      }).from(bookingGuests).where(and(
        eq(bookingGuests.bookingId, folioResult.folio.bookingId),
        eq(bookingGuests.isPrimary, true),
      )).limit(1);
      const statementRooms = await tx.select({
        id: bookingRooms.id,
        name: rooms.name,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
      }).from(bookingRooms)
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .where(eq(bookingRooms.bookingId, folioResult.folio.bookingId))
        .orderBy(rooms.name);
      const entryRows = await tx.select({ entry: folioEntries, createdByName: users.name })
        .from(folioEntries)
        .innerJoin(users, eq(users.id, folioEntries.createdBy))
        .where(eq(folioEntries.folioId, folioId))
        .orderBy(folioEntries.createdAt, folioEntries.id);
      const entries = entryRows.map(({ entry }) => entry);
      const totals = getFolioStatementTotals(entries);
      const reversedEntryIds = getReversedFolioEntryIds(entries);
      const primaryGuest = primaryGuestRows[0];

      return folioStatementSchema.parse({
        folioId: folioResult.folio.id,
        bookingId: folioResult.folio.bookingId,
        confirmationCode: folioResult.confirmationCode,
        bookingStatus: folioResult.bookingStatus,
        propertyName: folioResult.propertyName,
        timezone: folioResult.timezone,
        currency: folioResult.folio.currency,
        primaryGuestName: primaryGuest ? `${primaryGuest.firstName} ${primaryGuest.lastName}` : null,
        rooms: statementRooms,
        entries: entryRows.map(({ entry, createdByName }) => ({
          id: entry.id,
          type: entry.type,
          amountMinor: entry.amountMinor.toString(),
          description: entry.description,
          category: folioChargeCategorySchema.safeParse(entry.category).data ?? null,
          paymentMethod: paymentMethodSchema.safeParse(entry.paymentMethod).data ?? null,
          reversesEntryId: entry.reversesEntryId,
          isReversed: reversedEntryIds.has(entry.id),
          createdByName,
          createdAt: entry.createdAt.toISOString(),
        })),
        totalChargesMinor: totals.totalChargesMinor.toString(),
        totalAdjustmentsMinor: totals.totalAdjustmentsMinor.toString(),
        totalPaymentsMinor: totals.totalPaymentsMinor.toString(),
        totalRefundsMinor: totals.totalRefundsMinor.toString(),
        balanceMinor: totals.balanceMinor.toString(),
        isClosed: folioResult.folio.isClosed,
        generatedAt: new Date().toISOString(),
      });
    });
    return sendData(request, result);
  });

  const addEntry = async (
    request: FastifyRequest,
    type: "extra" | "payment" | "refund",
    input: EntryInput,
  ) => {
    const folioId = (request.params as { folioId: string }).folioId;
    const key = getIdempotencyKey(request);
    const hash = createHash("sha256").update(JSON.stringify({ folioId, type, ...input, amountMinor: input.amountMinor.toString() })).digest("hex");
    const idempotencyId = randomUUID();

    return withTenant(app.db, request.auth, async (tx) => {
      const [existing] = await tx.select().from(idempotencyKeys).where(and(
        eq(idempotencyKeys.tenantId, request.auth.tenantId),
        eq(idempotencyKeys.key, key),
      )).limit(1);
      if (existing) {
        if (existing.requestHash !== hash) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Bu anahtar farklı bir finansal işlem için kullanılmış.");
        if (existing.responseBody) return existing.responseBody;
        throw new AppError(409, "CONFLICT", "Aynı finansal işlem halen devam ediyor.");
      }

      const [folio] = await tx.select().from(folios).where(and(
        eq(folios.id, folioId),
        eq(folios.propertyId, request.auth.propertyId),
      )).for("update").limit(1);
      if (!folio) throw new AppError(404, "NOT_FOUND", "Folyo bulunamadı.");
      if (folio.isClosed) throw new AppError(409, "CONFLICT", "Kapalı folyoya yeni hareket eklenemez.");
      const entryCreatedAt = new Date();
      const [property] = type === "payment" || type === "refund"
        ? await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
          .from(properties)
          .where(eq(properties.id, folio.propertyId))
          .limit(1)
        : [];
      if ((type === "payment" || type === "refund") && !property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const [booking] = await tx.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, folio.bookingId)).limit(1);
      if (!booking) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if (type === "extra" && booking.status !== "confirmed" && booking.status !== "checked_in") {
        throw new AppError(409, "CONFLICT", "Tamamlanmış rezervasyona yeni ekstra ücret eklenemez.");
      }

      if (type === "refund") {
        const entries = await tx.select({
          type: folioEntries.type,
          amountMinor: folioEntries.amountMinor,
        }).from(folioEntries).where(eq(folioEntries.folioId, folioId));
        if (input.amountMinor > getRefundableFolioAmount(entries)) {
          throw new AppError(409, "CONFLICT", "İade tutarı kalan iade edilebilir tahsilat tutarını aşamaz.");
        }
      }

      await tx.insert(idempotencyKeys).values({
        id: idempotencyId,
        tenantId: request.auth.tenantId,
        key,
        requestHash: hash,
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      const [entry] = await tx.insert(folioEntries).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        folioId,
        type,
        amountMinor: input.amountMinor,
        description: input.description,
        category: input.category,
        paymentMethod: input.method,
        reference: input.reference,
        businessDate: property ? getBusinessDate(entryCreatedAt, property.timezone, property.businessDayCutoff) : null,
        businessDayCutoff: property?.businessDayCutoff ?? null,
        createdBy: request.auth.userId,
        createdAt: entryCreatedAt,
      }).returning();
      if (!entry) throw new AppError(500, "INTERNAL_ERROR", "Folyo hareketi oluşturulamadı.");
      if (booking.status === "checked_out" || booking.status === "cancelled" || booking.status === "no_show") {
        const updatedEntries = await tx.select({
          type: folioEntries.type,
          amountMinor: folioEntries.amountMinor,
        }).from(folioEntries).where(eq(folioEntries.folioId, folioId));
        if (shouldCloseDepartedFolio(updatedEntries)) {
          await tx.update(folios).set({ isClosed: true, updatedAt: new Date() }).where(eq(folios.id, folioId));
        }
      }
      const response = { ...entry, amountMinor: entry.amountMinor.toString() };
      await tx.update(idempotencyKeys).set({ responseStatus: 201, responseBody: response }).where(eq(idempotencyKeys.id, idempotencyId));
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: `folio.${type}_added`,
        entityType: "folio",
        entityId: folioId,
        metadata: { entryId: entry.id, amountMinor: entry.amountMinor.toString() },
      });
      return response;
    });
  };

  app.post("/folios/:folioId/charges", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = addChargeSchema.parse(request.body);
    const result = await addEntry(request, "extra", input);
    return reply.status(201).send(sendData(request, result));
  });

  app.post("/folios/:folioId/payments", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = addPaymentSchema.parse(request.body);
    const result = await addEntry(request, "payment", input);
    return reply.status(201).send(sendData(request, result));
  });

  app.post("/folios/:folioId/refunds", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const input = addRefundSchema.parse(request.body);
    const result = await addEntry(request, "refund", input);
    return reply.status(201).send(sendData(request, result));
  });

  app.post("/folios/:folioId/entries/:entryId/reverse", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const params = request.params as { folioId: string; entryId: string };
    const folioId = uuidSchema.parse(params.folioId);
    const entryId = uuidSchema.parse(params.entryId);
    const input = reverseFolioEntrySchema.parse(request.body);
    const key = getIdempotencyKey(request);
    const hash = createHash("sha256").update(JSON.stringify({ folioId, entryId, reason: input.reason })).digest("hex");
    const idempotencyId = randomUUID();

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [existing] = await tx.select().from(idempotencyKeys).where(and(
        eq(idempotencyKeys.tenantId, request.auth.tenantId),
        eq(idempotencyKeys.key, key),
      )).limit(1);
      if (existing) {
        if (existing.requestHash !== hash) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Bu anahtar farklı bir finansal işlem için kullanılmış.");
        if (existing.responseBody) return existing.responseBody;
        throw new AppError(409, "CONFLICT", "Aynı finansal işlem halen devam ediyor.");
      }

      const [folio] = await tx.select().from(folios).where(and(
        eq(folios.id, folioId),
        eq(folios.propertyId, request.auth.propertyId),
      )).for("update").limit(1);
      if (!folio) throw new AppError(404, "NOT_FOUND", "Folyo bulunamadı.");
      if (folio.isClosed) throw new AppError(409, "CONFLICT", "Kapalı folyodaki ekstra ücret iptal edilemez.");

      const entries = await tx.select().from(folioEntries).where(eq(folioEntries.folioId, folioId));
      const target = entries.find((entry) => entry.id === entryId);
      if (!target) throw new AppError(404, "NOT_FOUND", "İptal edilecek ekstra ücret bulunamadı.");
      const reversalState = getFolioEntryReversalState(target, entries);
      if (reversalState === "unsupported") throw new AppError(409, "CONFLICT", "Yalnızca manuel eklenen ekstra ücretler iptal edilebilir.");
      if (reversalState === "already_reversed") throw new AppError(409, "CONFLICT", "Bu ekstra ücret daha önce iptal edilmiş.");

      await tx.insert(idempotencyKeys).values({
        id: idempotencyId,
        tenantId: request.auth.tenantId,
        key,
        requestHash: hash,
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      const [reversal] = await tx.insert(folioEntries).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        folioId,
        type: "reversal",
        amountMinor: target.amountMinor,
        description: `Ücret iptali: ${input.reason}`,
        reversesEntryId: target.id,
        createdBy: request.auth.userId,
      }).returning();
      if (!reversal) throw new AppError(500, "INTERNAL_ERROR", "Ekstra ücret iptal kaydı oluşturulamadı.");
      const [booking] = await tx.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, folio.bookingId)).limit(1);
      if (!booking) throw new AppError(404, "NOT_FOUND", "Rezervasyon bulunamadı.");
      if ((booking.status === "checked_out" || booking.status === "cancelled" || booking.status === "no_show") && shouldCloseDepartedFolio([...entries, reversal])) {
        await tx.update(folios).set({ isClosed: true, updatedAt: new Date() }).where(eq(folios.id, folioId));
      }
      const response = { ...reversal, amountMinor: reversal.amountMinor.toString(), isReversed: false };
      await tx.update(idempotencyKeys).set({ responseStatus: 201, responseBody: response }).where(eq(idempotencyKeys.id, idempotencyId));
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: "folio.entry_reversed",
        entityType: "folio",
        entityId: folioId,
        metadata: { entryId: target.id, reversalEntryId: reversal.id, reason: input.reason },
      });
      return response;
    });
    return reply.status(201).send(sendData(request, result));
  });
};

export default folioRoutes;
