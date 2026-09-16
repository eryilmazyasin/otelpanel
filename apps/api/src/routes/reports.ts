import { and, eq, exists, gt, gte, inArray, isNull, lt, notExists, or } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { getBusinessDate, occupancyForecastQuerySchema, openBalancesReportSchema, sourcePerformanceQuerySchema, tgaMonthlyPreviewInputSchema, tgaMonthlyPreviewResponseSchema, type TgaMonthlyReportPayload, uuidSchema } from "@otelpanel/contracts";
import { actualStayGuestSegments, actualStaySegments, bookingGuests, bookingRooms, bookings, folioEntries, folios, properties, propertyTgaSettings, roomOutOfService, rooms, withTenant } from "@otelpanel/db";

import { getDailyOccupancyTotals } from "../domain/daily-occupancy.js";
import { getFolioBalance } from "../domain/folio-balance.js";
import { getSourcePerformanceReport } from "../domain/source-performance.js";
import { assembleTgaMonthlyStays, getTgaConfigBlockers } from "../domain/tga-monthly-preview.js";
import { buildTgaMonthlyReport, TgaReadinessError } from "../domain/tga-monthly-report.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const reportRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.post("/reports/tga-monthly-preview", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const input = tgaMonthlyPreviewInputSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [settings] = await tx.select({ provinceCode: propertyTgaSettings.provinceCode, districtCode: propertyTgaSettings.districtCode, officialRoomCount: propertyTgaSettings.officialRoomCount, officialBedCount: propertyTgaSettings.officialBedCount, isEnabled: propertyTgaSettings.isEnabled })
        .from(propertyTgaSettings).where(eq(propertyTgaSettings.propertyId, input.propertyId)).limit(1);
      const configBlockers = getTgaConfigBlockers(settings);
      const summary = { completedStayCount: 0, roomSegmentCount: 0, guestSegmentCount: 0 };
      if (configBlockers.length > 0) return tgaMonthlyPreviewResponseSchema.parse({ propertyId: input.propertyId, reportMonth: input.reportMonth, status: "blocked", blockers: configBlockers, payload: null, sourceSummary: summary });
      if (input.openDays === 0) {
        const payload = buildTgaMonthlyReport({ id: input.propertyId, reportMonth: input.reportMonth, provinceCode: settings!.provinceCode!, districtCode: settings!.districtCode!, roomCount: settings!.officialRoomCount!, bedCount: settings!.officialBedCount!, openDays: 0, stays: [] });
        return tgaMonthlyPreviewResponseSchema.parse({ propertyId: input.propertyId, reportMonth: input.reportMonth, status: "ready", blockers: [], payload, sourceSummary: summary });
      }
      const monthStart = `${input.reportMonth}-01`;
      const monthEndDate = new Date(`${monthStart}T00:00:00Z`); monthEndDate.setUTCMonth(monthEndDate.getUTCMonth() + 1);
      const monthEnd = monthEndDate.toISOString().slice(0, 10);
      const bookingRows = await tx.select({ id: bookings.id }).from(bookings).where(and(
        eq(bookings.propertyId, input.propertyId), eq(bookings.status, "checked_out"),
        exists(tx.select({ id: actualStaySegments.id }).from(actualStaySegments).where(and(
          eq(actualStaySegments.bookingId, bookings.id),
          lt(actualStaySegments.startedOn, monthEnd),
          or(isNull(actualStaySegments.endedOn), gt(actualStaySegments.endedOn, monthStart)),
        ))),
      ));
      const bookingIds = bookingRows.map((row) => row.id);
      const roomRows = bookingIds.length === 0 ? [] : await tx.select({ id: actualStaySegments.id, bookingId: actualStaySegments.bookingId, startedOn: actualStaySegments.startedOn, endedOn: actualStaySegments.endedOn }).from(actualStaySegments).where(inArray(actualStaySegments.bookingId, bookingIds));
      const guestRows = bookingIds.length === 0 ? [] : await tx.select({ id: actualStayGuestSegments.id, bookingId: actualStayGuestSegments.bookingId, bookingGuestId: actualStayGuestSegments.bookingGuestId, actualStaySegmentId: actualStayGuestSegments.actualStaySegmentId, nationalityCode: actualStayGuestSegments.nationalityCode, startedOn: actualStayGuestSegments.startedOn, endedOn: actualStayGuestSegments.endedOn }).from(actualStayGuestSegments).where(inArray(actualStayGuestSegments.bookingId, bookingIds));
      const assembled = assembleTgaMonthlyStays(input.reportMonth, roomRows, guestRows);
      const blockers = [...assembled.blockers];
      if (assembled.stays.length === 0 && blockers.length === 0) blockers.push({ code: "NO_COMPLETED_STAY", message: "Rapor ayı için tamamlanmış fiilî konaklama bulunamadı." });
      let payload: TgaMonthlyReportPayload | null = null;
      if (blockers.length === 0) {
        try { payload = buildTgaMonthlyReport({ id: input.propertyId, reportMonth: input.reportMonth, provinceCode: settings!.provinceCode!, districtCode: settings!.districtCode!, roomCount: settings!.officialRoomCount!, bedCount: settings!.officialBedCount!, openDays: input.openDays, averageNetEurPrice: input.averageNetEurPrice, stays: assembled.stays }); }
        catch (error) { if (error instanceof TgaReadinessError) blockers.push({ code: error.message.includes("fiyat") ? "PRICE_REQUIRED" : "NO_COMPLETED_STAY", message: error.message }); else throw error; }
      }
      return tgaMonthlyPreviewResponseSchema.parse({ propertyId: input.propertyId, reportMonth: input.reportMonth, status: blockers.length === 0 ? "ready" : "blocked", blockers, payload, sourceSummary: assembled.sourceSummary });
    });
    return sendData(request, result);
  });

  app.get("/reports/occupancy-forecast", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const query = occupancyForecastQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      const rangeEnd = addDays(businessDate, query.days);
      const inventoryRooms = await tx.select({ id: rooms.id, isActive: rooms.isActive })
        .from(rooms).where(eq(rooms.propertyId, query.propertyId));
      const activeRoomIds = inventoryRooms.filter((room) => room.isActive).map((room) => room.id);
      const outOfServiceRows = await tx.select({ roomId: roomOutOfService.roomId, startsOn: roomOutOfService.startsOn, endsOn: roomOutOfService.endsOn })
        .from(roomOutOfService).where(and(
          eq(roomOutOfService.propertyId, query.propertyId),
          isNull(roomOutOfService.cancelledAt),
          lt(roomOutOfService.startsOn, rangeEnd),
          gt(roomOutOfService.endsOn, businessDate),
        ));
      const reservedRoomRows = await tx.select({ roomId: bookingRooms.roomId, checkIn: bookingRooms.checkIn, checkOut: bookingRooms.checkOut })
        .from(bookingRooms).where(and(
          eq(bookingRooms.propertyId, query.propertyId),
          inArray(bookingRooms.occupancyStatus, ["confirmed", "checked_in"]),
          lt(bookingRooms.checkIn, rangeEnd),
          gt(bookingRooms.checkOut, businessDate),
        ));

      const days = Array.from({ length: query.days }, (_, index) => {
        const date = addDays(businessDate, index);
        const totals = getDailyOccupancyTotals({
          totalRoomCount: inventoryRooms.length,
          activeRoomIds,
          outOfServiceRoomIds: outOfServiceRows.filter((entry) => entry.startsOn <= date && entry.endsOn > date).map((entry) => entry.roomId),
          occupiedRoomIds: reservedRoomRows.filter((room) => room.checkIn <= date && room.checkOut > date).map((room) => room.roomId),
        });
        return {
          date,
          sellableRooms: totals.sellableRooms,
          reservedRooms: totals.occupiedRooms,
          availableRooms: totals.vacantRooms,
          outOfServiceRooms: totals.outOfServiceRooms,
          occupancyRate: totals.occupancyRate,
        };
      });
      return { businessDate, days };
    });
    return sendData(request, result);
  });

  app.get("/reports/open-balances", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const propertyId = uuidSchema.parse((request.query as { propertyId?: string }).propertyId);
    requireProperty(request, propertyId);

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({ currency: properties.currency }).from(properties)
        .where(eq(properties.id, propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const openFolios = await tx.select({
        folioId: folios.id,
        bookingId: bookings.id,
        confirmationCode: bookings.confirmationCode,
        bookingStatus: bookings.status,
      }).from(folios)
        .innerJoin(bookings, eq(bookings.id, folios.bookingId))
        .where(and(eq(folios.propertyId, propertyId), eq(folios.isClosed, false)));
      const folioIds = openFolios.map((folio) => folio.folioId);
      const bookingIds = openFolios.map((folio) => folio.bookingId);
      if (folioIds.length === 0) return openBalancesReportSchema.parse({
        currency: property.currency,
        receivableCount: 0,
        creditCount: 0,
        totalReceivableMinor: "0",
        totalCreditMinor: "0",
        items: [],
      });
      const entries = await tx.select({ folioId: folioEntries.folioId, type: folioEntries.type, amountMinor: folioEntries.amountMinor })
        .from(folioEntries).where(inArray(folioEntries.folioId, folioIds));
      const primaryGuests = await tx.select({ bookingId: bookingGuests.bookingId, firstName: bookingGuests.firstName, lastName: bookingGuests.lastName })
        .from(bookingGuests).where(and(inArray(bookingGuests.bookingId, bookingIds), eq(bookingGuests.isPrimary, true)));
      const stayRooms = await tx.select({ bookingId: bookingRooms.bookingId, roomName: rooms.name, checkIn: bookingRooms.checkIn, checkOut: bookingRooms.checkOut })
        .from(bookingRooms).innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .where(inArray(bookingRooms.bookingId, bookingIds));

      const items = openFolios.flatMap((folio) => {
        const balance = getFolioBalance(entries.filter((entry) => entry.folioId === folio.folioId));
        if (balance === 0n) return [];
        const guest = primaryGuests.find((item) => item.bookingId === folio.bookingId);
        const bookingRoomRows = stayRooms.filter((room) => room.bookingId === folio.bookingId);
        const checkIns = bookingRoomRows.map((room) => room.checkIn).sort();
        const checkOuts = bookingRoomRows.map((room) => room.checkOut).sort();
        const checkIn = checkIns[0];
        const checkOut = checkOuts.at(-1);
        if (!checkIn || !checkOut) return [];
        return [{
          ...folio,
          primaryGuestName: guest ? `${guest.firstName} ${guest.lastName}` : null,
          roomNames: [...new Set(bookingRoomRows.map((room) => room.roomName))].sort(),
          checkIn,
          checkOut,
          balanceMinor: balance.toString(),
        }];
      }).sort((left, right) => left.checkOut.localeCompare(right.checkOut));
      const receivables = items.filter((item) => BigInt(item.balanceMinor) > 0n);
      const credits = items.filter((item) => BigInt(item.balanceMinor) < 0n);
      return openBalancesReportSchema.parse({
        currency: property.currency,
        receivableCount: receivables.length,
        creditCount: credits.length,
        totalReceivableMinor: receivables.reduce((total, item) => total + BigInt(item.balanceMinor), 0n).toString(),
        totalCreditMinor: credits.reduce((total, item) => total + -BigInt(item.balanceMinor), 0n).toString(),
        items,
      });
    });
    return sendData(request, result);
  });

  app.get("/reports/source-performance", async (request) => {
    requireRoles(request, ["owner", "manager"]);
    const query = sourcePerformanceQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx) => {
      // Reservation-level planned arrival is the latest check-in among all assigned rooms.
      const arrivalRangeCondition = and(
        exists(tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.bookingId, bookings.id),
          gte(bookingRooms.checkIn, query.from),
        ))),
        notExists(tx.select({ id: bookingRooms.id }).from(bookingRooms).where(and(
          eq(bookingRooms.bookingId, bookings.id),
          gt(bookingRooms.checkIn, query.to),
        ))),
      );
      const bookingRows = await tx.select({
        id: bookings.id,
        source: bookings.source,
        status: bookings.status,
      }).from(bookings).where(and(eq(bookings.propertyId, query.propertyId), arrivalRangeCondition));
      const bookingIds = bookingRows.map((booking) => booking.id);
      const roomRows = bookingIds.length === 0 ? [] : await tx.select({
        bookingId: bookingRooms.bookingId,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
      }).from(bookingRooms).where(inArray(bookingRooms.bookingId, bookingIds));

      return getSourcePerformanceReport(query.from, query.to, bookingRows, roomRows);
    });
    return sendData(request, result);
  });
};

export default reportRoutes;
