import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { getBusinessDate, occupancyForecastQuerySchema } from "@otelpanel/contracts";
import { bookingRooms, properties, roomOutOfService, rooms, withTenant } from "@otelpanel/db";

import { getDailyOccupancyTotals } from "../domain/daily-occupancy.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const reportRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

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
};

export default reportRoutes;
