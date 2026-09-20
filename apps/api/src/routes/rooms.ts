import { and, desc, eq, gt, inArray, isNull, lt, notExists, or, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import {
  availabilityQuerySchema,
  createRoomOutOfServiceSchema,
  createRoomSchema,
  createRoomTypeSchema,
  getBusinessDate,
  inventoryRoomListQuerySchema,
  roomOutOfServiceListQuerySchema,
  roomListQuerySchema,
  seasonalRateInputSchema,
  seasonalRateListQuerySchema,
  seasonalRateQuoteQuerySchema,
  seasonalRateUpdateSchema,
  sameDayTurnoverQuerySchema,
  updateHousekeepingSchema,
  updateRoomSchema,
  updateRoomTypeSchema,
  uuidSchema,
} from "@otelpanel/contracts";
import {
  auditLogs,
  bookings,
  bookingRooms,
  housekeepingHistory,
  properties,
  roomHousekeeping,
  roomOutOfService,
  rooms,
  roomTypes,
  seasonalRates,
  users,
  withTenant,
} from "@otelpanel/db";

import { getSameDayTurnoverRooms } from "../domain/same-day-turnover.js";
import { quoteSeasonalRate } from "../domain/seasonal-rates.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const serializeRoomType = (roomType: typeof roomTypes.$inferSelect) => ({
  ...roomType,
  defaultNightlyRateMinor: roomType.defaultNightlyRateMinor.toString(),
});

const serializeRoomOutOfService = (entry: Pick<typeof roomOutOfService.$inferSelect, "id" | "roomId" | "startsOn" | "endsOn" | "reason" | "cancelledAt" | "createdAt"> & { roomName: string }) => ({
  id: entry.id,
  roomId: entry.roomId,
  roomName: entry.roomName,
  startsOn: entry.startsOn,
  endsOn: entry.endsOn,
  reason: entry.reason,
  cancelledAt: entry.cancelledAt?.toISOString() ?? null,
  createdAt: entry.createdAt.toISOString(),
});

const serializeSeasonalRate = (entry: typeof seasonalRates.$inferSelect & { roomTypeName: string }) => ({
  id: entry.id,
  roomTypeId: entry.roomTypeId,
  roomTypeName: entry.roomTypeName,
  name: entry.name,
  startsOn: entry.startsOn,
  endsOn: entry.endsOn,
  weekdayNightlyRateMinor: entry.weekdayNightlyRateMinor.toString(),
  weekendNightlyRateMinor: entry.weekendNightlyRateMinor.toString(),
  createdAt: entry.createdAt.toISOString(),
  updatedAt: entry.updatedAt.toISOString(),
});

const roomRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/room-types", async (request) => {
    const query = roomListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const rows = await tx.select().from(roomTypes)
        .where(and(eq(roomTypes.propertyId, query.propertyId), eq(roomTypes.tenantId, request.auth.tenantId)))
        .orderBy(roomTypes.name);
      return rows.map(serializeRoomType);
    });
    return sendData(request, data);
  });

  app.post("/room-types", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const input = createRoomTypeSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const [created] = await withTenant(app.db, request.auth, (tx) => tx.insert(roomTypes).values({
      tenantId: request.auth.tenantId,
      propertyId: input.propertyId,
      name: input.name,
      capacityAdults: input.capacityAdults,
      capacityChildren: input.capacityChildren,
      defaultNightlyRateMinor: input.defaultNightlyRateMinor,
    }).returning());
    return reply.status(201).send(sendData(request, created ? serializeRoomType(created) : created));
  });

  app.patch("/room-types/:roomTypeId", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const input = updateRoomTypeSchema.parse(request.body);
    const roomTypeId = (request.params as { roomTypeId: string }).roomTypeId;
    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select({ id: roomTypes.id }).from(roomTypes).where(and(
        eq(roomTypes.id, roomTypeId),
        eq(roomTypes.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Oda tipi bulunamadı.");

      const [row] = await tx.update(roomTypes).set({ ...input, updatedAt: new Date() }).where(and(
        eq(roomTypes.id, roomTypeId),
        eq(roomTypes.propertyId, request.auth.propertyId),
      )).returning();
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: "room_type.updated",
        entityType: "room_type",
        entityId: roomTypeId,
      });
      return row;
    });
    return sendData(request, updated ? serializeRoomType(updated) : updated);
  });

  app.get("/seasonal-rates", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = seasonalRateListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const rows = await withTenant(app.db, request.auth, (tx) => tx.select({
      id: seasonalRates.id,
      tenantId: seasonalRates.tenantId,
      propertyId: seasonalRates.propertyId,
      roomTypeId: seasonalRates.roomTypeId,
      name: seasonalRates.name,
      startsOn: seasonalRates.startsOn,
      endsOn: seasonalRates.endsOn,
      weekdayNightlyRateMinor: seasonalRates.weekdayNightlyRateMinor,
      weekendNightlyRateMinor: seasonalRates.weekendNightlyRateMinor,
      createdAt: seasonalRates.createdAt,
      updatedAt: seasonalRates.updatedAt,
      roomTypeName: roomTypes.name,
    }).from(seasonalRates).innerJoin(roomTypes, eq(roomTypes.id, seasonalRates.roomTypeId)).where(and(
      eq(seasonalRates.propertyId, query.propertyId),
      query.roomTypeId ? eq(seasonalRates.roomTypeId, query.roomTypeId) : undefined,
    )).orderBy(seasonalRates.startsOn, roomTypes.name));
    return sendData(request, rows.map(serializeSeasonalRate));
  });

  app.get("/seasonal-rates/quote", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = seasonalRateQuoteQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const quote = await withTenant(app.db, request.auth, async (tx) => {
      const [room] = await tx.select({
        id: rooms.id,
        roomTypeId: roomTypes.id,
        defaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
      }).from(rooms).innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId)).where(and(
        eq(rooms.id, query.roomId),
        eq(rooms.propertyId, query.propertyId),
        eq(rooms.isActive, true),
      )).limit(1);
      if (!room) throw new AppError(404, "NOT_FOUND", "Oda bulunamadı.");
      const rates = await tx.select({
        id: seasonalRates.id,
        startsOn: seasonalRates.startsOn,
        endsOn: seasonalRates.endsOn,
        weekdayNightlyRateMinor: seasonalRates.weekdayNightlyRateMinor,
        weekendNightlyRateMinor: seasonalRates.weekendNightlyRateMinor,
      }).from(seasonalRates).where(and(
        eq(seasonalRates.roomTypeId, room.roomTypeId),
        lt(seasonalRates.startsOn, query.to),
        gt(seasonalRates.endsOn, query.from),
      ));
      return {
        roomId: room.id,
        roomTypeId: room.roomTypeId,
        from: query.from,
        to: query.to,
        ...quoteSeasonalRate({ from: query.from, to: query.to, defaultNightlyRateMinor: room.defaultNightlyRateMinor, seasonalRates: rates }),
      };
    });
    return sendData(request, { ...quote, nightlyRateMinor: quote.nightlyRateMinor.toString() });
  });

  app.post("/seasonal-rates", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const input = seasonalRateInputSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const created = await withTenant(app.db, request.auth, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${input.roomTypeId}:seasonal-rate`}, 0))`);
      const [roomType] = await tx.select({ id: roomTypes.id, name: roomTypes.name }).from(roomTypes).where(and(
        eq(roomTypes.id, input.roomTypeId),
        eq(roomTypes.propertyId, input.propertyId),
      )).limit(1);
      if (!roomType) throw new AppError(404, "NOT_FOUND", "Oda tipi bulunamadı.");
      const [conflict] = await tx.select({ id: seasonalRates.id }).from(seasonalRates).where(and(
        eq(seasonalRates.roomTypeId, input.roomTypeId),
        lt(seasonalRates.startsOn, input.endsOn),
        gt(seasonalRates.endsOn, input.startsOn),
      )).limit(1);
      if (conflict) throw new AppError(409, "CONFLICT", "Bu oda tipinde seçilen tarihler başka bir sezonla çakışıyor.");
      const [row] = await tx.insert(seasonalRates).values({ tenantId: request.auth.tenantId, ...input }).returning();
      if (!row) throw new AppError(500, "INTERNAL_ERROR", "Sezon fiyatı oluşturulamadı.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId: input.propertyId, actorUserId: request.auth.userId, action: "seasonal_rate.created", entityType: "seasonal_rate", entityId: row.id });
      return serializeSeasonalRate({ ...row, roomTypeName: roomType.name });
    });
    return reply.status(201).send(sendData(request, created));
  });

  app.patch("/seasonal-rates/:seasonalRateId", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const input = seasonalRateUpdateSchema.parse(request.body);
    const seasonalRateId = uuidSchema.parse((request.params as { seasonalRateId: string }).seasonalRateId);
    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select({
        id: seasonalRates.id,
        propertyId: seasonalRates.propertyId,
        roomTypeId: seasonalRates.roomTypeId,
        startsOn: seasonalRates.startsOn,
        endsOn: seasonalRates.endsOn,
      }).from(seasonalRates).where(and(eq(seasonalRates.id, seasonalRateId), eq(seasonalRates.propertyId, request.auth.propertyId))).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Sezon fiyatı bulunamadı.");
      const startsOn = input.startsOn ?? current.startsOn;
      const endsOn = input.endsOn ?? current.endsOn;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${current.roomTypeId}:seasonal-rate`}, 0))`);
      const [conflict] = await tx.select({ id: seasonalRates.id }).from(seasonalRates).where(and(
        eq(seasonalRates.roomTypeId, current.roomTypeId),
        sql`${seasonalRates.id} <> ${seasonalRateId}`,
        lt(seasonalRates.startsOn, endsOn),
        gt(seasonalRates.endsOn, startsOn),
      )).limit(1);
      if (conflict) throw new AppError(409, "CONFLICT", "Bu oda tipinde seçilen tarihler başka bir sezonla çakışıyor.");
      const [row] = await tx.update(seasonalRates).set({ ...input, startsOn, endsOn, updatedAt: new Date() }).where(eq(seasonalRates.id, seasonalRateId)).returning();
      if (!row) throw new AppError(500, "INTERNAL_ERROR", "Sezon fiyatı güncellenemedi.");
      const [roomType] = await tx.select({ name: roomTypes.name }).from(roomTypes).where(eq(roomTypes.id, current.roomTypeId)).limit(1);
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId: request.auth.propertyId, actorUserId: request.auth.userId, action: "seasonal_rate.updated", entityType: "seasonal_rate", entityId: seasonalRateId });
      return serializeSeasonalRate({ ...row, roomTypeName: roomType?.name ?? "" });
    });
    return sendData(request, updated);
  });

  app.delete("/seasonal-rates/:seasonalRateId", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const seasonalRateId = uuidSchema.parse((request.params as { seasonalRateId: string }).seasonalRateId);
    const deleted = await withTenant(app.db, request.auth, async (tx) => {
      const [row] = await tx.delete(seasonalRates).where(and(eq(seasonalRates.id, seasonalRateId), eq(seasonalRates.propertyId, request.auth.propertyId))).returning({ id: seasonalRates.id });
      if (!row) throw new AppError(404, "NOT_FOUND", "Sezon fiyatı bulunamadı.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId: request.auth.propertyId, actorUserId: request.auth.userId, action: "seasonal_rate.deleted", entityType: "seasonal_rate", entityId: seasonalRateId });
      return row;
    });
    return sendData(request, deleted);
  });

  app.get("/rooms", async (request) => {
    const query = inventoryRoomListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, (tx) => tx
      .select({
        id: rooms.id,
        name: rooms.name,
        floor: rooms.floor,
        roomTypeId: roomTypes.id,
        roomTypeName: roomTypes.name,
        capacityAdults: roomTypes.capacityAdults,
        capacityChildren: roomTypes.capacityChildren,
        defaultNightlyRateMinor: roomTypes.defaultNightlyRateMinor,
        isActive: rooms.isActive,
        housekeepingStatus: roomHousekeeping.status,
        housekeepingNote: roomHousekeeping.note,
        housekeepingUpdatedAt: roomHousekeeping.updatedAt,
        housekeepingChangedByName: users.name,
      })
      .from(rooms)
      .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
      .leftJoin(roomHousekeeping, eq(roomHousekeeping.roomId, rooms.id))
      .leftJoin(users, eq(users.id, roomHousekeeping.changedBy))
      .where(and(eq(rooms.propertyId, query.propertyId), query.includeInactive ? undefined : eq(rooms.isActive, true)))
      .orderBy(rooms.name)
      .then((rows) => rows.map((room) => ({
        ...room,
        defaultNightlyRateMinor: room.defaultNightlyRateMinor.toString(),
        housekeepingUpdatedAt: room.housekeepingUpdatedAt?.toISOString() ?? null,
      }))));
    return sendData(request, data);
  });

  app.get("/rooms/same-day-turnovers", async (request) => {
    requireRoles(request, ["owner", "manager", "reception", "housekeeping"]);
    const query = sameDayTurnoverQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({
        timezone: properties.timezone,
        businessDayCutoff: properties.businessDayCutoff,
      }).from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");

      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      const candidates = await tx.select({
        roomId: bookingRooms.roomId,
        roomName: rooms.name,
        housekeepingStatus: roomHousekeeping.status,
        bookingId: bookings.id,
        confirmationCode: bookings.confirmationCode,
        bookingStatus: bookings.status,
        occupancyStatus: bookingRooms.occupancyStatus,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
      }).from(bookingRooms)
        .innerJoin(bookings, eq(bookings.id, bookingRooms.bookingId))
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .leftJoin(roomHousekeeping, eq(roomHousekeeping.roomId, rooms.id))
        .where(and(
          eq(bookingRooms.propertyId, query.propertyId),
          or(eq(bookingRooms.checkIn, businessDate), eq(bookingRooms.checkOut, businessDate)),
        ));

      return { businessDate, rooms: getSameDayTurnoverRooms(candidates, businessDate) };
    });
    return sendData(request, data);
  });

  app.get("/rooms/out-of-service", async (request) => {
    requireRoles(request, ["owner", "manager", "reception", "housekeeping"]);
    const query = roomOutOfServiceListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const rows = await tx.select({
        id: roomOutOfService.id,
        tenantId: roomOutOfService.tenantId,
        propertyId: roomOutOfService.propertyId,
        roomId: roomOutOfService.roomId,
        roomName: rooms.name,
        startsOn: roomOutOfService.startsOn,
        endsOn: roomOutOfService.endsOn,
        reason: roomOutOfService.reason,
        cancelledAt: roomOutOfService.cancelledAt,
        cancelledBy: roomOutOfService.cancelledBy,
        createdAt: roomOutOfService.createdAt,
        updatedAt: roomOutOfService.updatedAt,
      }).from(roomOutOfService)
        .innerJoin(rooms, eq(rooms.id, roomOutOfService.roomId))
        .where(eq(roomOutOfService.propertyId, query.propertyId))
        .orderBy(desc(roomOutOfService.createdAt));
      return rows.map(serializeRoomOutOfService);
    });
    return sendData(request, data);
  });

  app.get("/rooms/:roomId/housekeeping-history", async (request) => {
    requireRoles(request, ["owner", "manager", "reception", "housekeeping"]);
    const roomId = uuidSchema.parse((request.params as { roomId: string }).roomId);
    const data = await withTenant(app.db, request.auth, async (tx) => {
      const [room] = await tx.select({ id: rooms.id }).from(rooms).where(and(
        eq(rooms.id, roomId),
        eq(rooms.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!room) throw new AppError(404, "NOT_FOUND", "Oda bulunamadı.");

      const rows = await tx.select({
        id: housekeepingHistory.id,
        fromStatus: housekeepingHistory.fromStatus,
        toStatus: housekeepingHistory.toStatus,
        note: housekeepingHistory.note,
        actorName: users.name,
        createdAt: housekeepingHistory.createdAt,
      }).from(housekeepingHistory)
        .innerJoin(users, eq(users.id, housekeepingHistory.changedBy))
        .where(and(
          eq(housekeepingHistory.roomId, roomId),
          eq(housekeepingHistory.propertyId, request.auth.propertyId),
        ))
        .orderBy(desc(housekeepingHistory.createdAt))
        .limit(20);
      return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
    });
    return sendData(request, data);
  });

  app.post("/rooms/:roomId/out-of-service", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const roomId = uuidSchema.parse((request.params as { roomId: string }).roomId);
    const input = createRoomOutOfServiceSchema.parse(request.body);
    const created = await withTenant(app.db, request.auth, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${request.auth.tenantId}:${roomId}:inventory`}, 0))`);
      const [room] = await tx.select({ id: rooms.id, name: rooms.name, isActive: rooms.isActive }).from(rooms).where(and(
        eq(rooms.id, roomId),
        eq(rooms.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!room) throw new AppError(404, "NOT_FOUND", "Oda bulunamadı.");
      if (!room.isActive) throw new AppError(409, "CONFLICT", "Pasif oda ayrıca satış dışı bırakılamaz.");
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff }).from(properties)
        .where(eq(properties.id, request.auth.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      if (input.startsOn < businessDate) throw new AppError(400, "VALIDATION_ERROR", "Geçmiş bir işletme günü için satış dışı kaydı oluşturulamaz.");

      const [bookingConflict] = await tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
        eq(bookingRooms.roomId, roomId),
        inArray(bookingRooms.occupancyStatus, ["confirmed", "checked_in"]),
        lt(bookingRooms.checkIn, input.endsOn),
        gt(bookingRooms.checkOut, input.startsOn),
      )).limit(1);
      if (bookingConflict) {
        throw new AppError(409, "CONFLICT", `Oda ${room.name} seçilen tarih aralığında aktif bir rezervasyona sahip.`);
      }

      const [existingBlock] = await tx.select({ id: roomOutOfService.id }).from(roomOutOfService).where(and(
        eq(roomOutOfService.roomId, roomId),
        isNull(roomOutOfService.cancelledAt),
        lt(roomOutOfService.startsOn, input.endsOn),
        gt(roomOutOfService.endsOn, input.startsOn),
      )).limit(1);
      if (existingBlock) throw new AppError(409, "CONFLICT", `Oda ${room.name} bu tarih aralığında zaten satış dışı.`);

      const [entry] = await tx.insert(roomOutOfService).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        roomId,
        ...input,
      }).returning();
      if (!entry) throw new AppError(500, "INTERNAL_ERROR", "Satış dışı kaydı oluşturulamadı.");
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: "room.out_of_service.created",
        entityType: "room",
        entityId: roomId,
        metadata: { entryId: entry.id, startsOn: entry.startsOn, endsOn: entry.endsOn, reason: entry.reason },
      });
      return serializeRoomOutOfService({ ...entry, roomName: room.name });
    });
    return reply.status(201).send(sendData(request, created));
  });

  app.delete("/rooms/out-of-service/:entryId", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const entryId = uuidSchema.parse((request.params as { entryId: string }).entryId);
    const cancelled = await withTenant(app.db, request.auth, async (tx) => {
      const [entry] = await tx.select({
        id: roomOutOfService.id,
        roomId: roomOutOfService.roomId,
        roomName: rooms.name,
        startsOn: roomOutOfService.startsOn,
        endsOn: roomOutOfService.endsOn,
        reason: roomOutOfService.reason,
        cancelledAt: roomOutOfService.cancelledAt,
        createdAt: roomOutOfService.createdAt,
      }).from(roomOutOfService)
        .innerJoin(rooms, eq(rooms.id, roomOutOfService.roomId))
        .where(and(eq(roomOutOfService.id, entryId), eq(roomOutOfService.propertyId, request.auth.propertyId)))
        .limit(1);
      if (!entry) throw new AppError(404, "NOT_FOUND", "Satış dışı kaydı bulunamadı.");
      if (entry.cancelledAt) return entry;
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff }).from(properties)
        .where(eq(properties.id, request.auth.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      if (entry.endsOn <= businessDate) throw new AppError(409, "CONFLICT", "Tamamlanmış satış dışı dönemi iptal edilemez.");

      const cancelledAt = new Date();
      await tx.update(roomOutOfService).set({ cancelledAt, cancelledBy: request.auth.userId, updatedAt: cancelledAt }).where(eq(roomOutOfService.id, entryId));
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: "room.out_of_service.cancelled",
        entityType: "room",
        entityId: entry.roomId,
        metadata: { entryId, startsOn: entry.startsOn, endsOn: entry.endsOn, reason: entry.reason },
      });
      return { ...entry, cancelledAt };
    });
    return sendData(request, serializeRoomOutOfService(cancelled));
  });

  app.post("/rooms", async (request, reply) => {
    requireRoles(request, ["owner", "manager"]);
    const input = createRoomSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const created = await withTenant(app.db, request.auth, async (tx) => {
      const [room] = await tx.insert(rooms).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        roomTypeId: input.roomTypeId,
        name: input.name,
        floor: input.floor,
      }).returning();
      if (!room) throw new AppError(500, "INTERNAL_ERROR", "Oda oluşturulamadı.");
      await tx.insert(roomHousekeeping).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        roomId: room.id,
        status: "clean",
        changedBy: request.auth.userId,
      });
      return room;
    });
    return reply.status(201).send(sendData(request, created));
  });

  app.patch("/rooms/:roomId", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const input = updateRoomSchema.parse(request.body);
    const roomId = (request.params as { roomId: string }).roomId;
    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select().from(rooms).where(and(
        eq(rooms.id, roomId),
        eq(rooms.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Oda bulunamadı.");

      if (input.roomTypeId) {
        const [type] = await tx.select({ id: roomTypes.id }).from(roomTypes).where(and(
          eq(roomTypes.id, input.roomTypeId),
          eq(roomTypes.propertyId, request.auth.propertyId),
        )).limit(1);
        if (!type) throw new AppError(400, "VALIDATION_ERROR", "Seçilen oda tipi bu tesise ait değil.");
      }

      if (input.isActive === false && current.isActive) {
        const [activeBooking] = await tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.roomId, roomId),
          inArray(bookingRooms.occupancyStatus, ["confirmed", "checked_in"]),
        )).limit(1);
        if (activeBooking) {
          throw new AppError(
            409,
            "CONFLICT",
            "Oda, onaylanmış veya devam eden bir rezervasyona bağlıyken pasife alınamaz. Önce rezervasyonu başka odaya taşıyın, iptal edin ya da konaklamayı tamamlayın.",
          );
        }
      }

      const [row] = await tx.update(rooms).set({ ...input, updatedAt: new Date() }).where(and(
        eq(rooms.id, roomId),
        eq(rooms.propertyId, request.auth.propertyId),
      )).returning();
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: input.isActive === false ? "room.deactivated" : input.isActive === true ? "room.activated" : "room.updated",
        entityType: "room",
        entityId: roomId,
      });
      return row;
    });
    return sendData(request, updated);
  });

  app.get("/rooms/availability", async (request) => {
    const query = availabilityQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const data = await withTenant(app.db, request.auth, (tx) => tx
      .select({ id: rooms.id, name: rooms.name, roomTypeId: rooms.roomTypeId, roomTypeName: roomTypes.name })
      .from(rooms)
      .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
      .where(and(
        eq(rooms.propertyId, query.propertyId),
        eq(rooms.isActive, true),
        notExists(tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.roomId, rooms.id),
          inArray(bookingRooms.occupancyStatus, ["confirmed", "checked_in"]),
          lt(bookingRooms.checkIn, query.to),
          gt(bookingRooms.checkOut, query.from),
        ))),
        notExists(tx.select({ id: roomOutOfService.id }).from(roomOutOfService).where(and(
          eq(roomOutOfService.roomId, rooms.id),
          isNull(roomOutOfService.cancelledAt),
          lt(roomOutOfService.startsOn, query.to),
          gt(roomOutOfService.endsOn, query.from),
        ))),
      ))
      .orderBy(rooms.name));
    return sendData(request, data);
  });

  app.patch("/rooms/:roomId/housekeeping-status", async (request) => {
    requireRoles(request, ["owner", "manager", "reception", "housekeeping"]);
    const input = updateHousekeepingSchema.parse(request.body);
    const roomId = (request.params as { roomId: string }).roomId;
    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select().from(roomHousekeeping).where(and(
        eq(roomHousekeeping.roomId, roomId),
        eq(roomHousekeeping.propertyId, request.auth.propertyId),
      )).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Oda bulunamadı.");

      const [row] = await tx.update(roomHousekeeping).set({
        status: input.status,
        note: input.note,
        changedBy: request.auth.userId,
        updatedAt: new Date(),
      }).where(eq(roomHousekeeping.roomId, roomId)).returning();
      await tx.insert(housekeepingHistory).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        roomId,
        fromStatus: current.status,
        toStatus: input.status,
        note: input.note,
        changedBy: request.auth.userId,
      });
      return row;
    });
    return sendData(request, updated);
  });
};

export default roomRoutes;
