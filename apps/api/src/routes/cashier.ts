import { and, desc, eq, inArray, lte } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { dailyCashSummaryQuerySchema } from "@otelpanel/contracts";
import { bookingGuests, bookings, folioEntries, folios, properties, propertyBusinessDayCutoffHistory, users, withTenant } from "@otelpanel/db";

import { getDailyCashTotals, normalizeCashierPaymentMethod } from "../domain/daily-cash-summary.js";
import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const cashierRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/cashier/daily-summary", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = dailyCashSummaryQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [property] = await tx.select({
        timezone: properties.timezone,
        businessDayCutoff: properties.businessDayCutoff,
        currency: properties.currency,
      }).from(properties).where(and(
        eq(properties.id, query.propertyId),
        eq(properties.tenantId, request.auth.tenantId),
      )).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");

      const [historicalCutoff] = await tx.select({ businessDayCutoff: propertyBusinessDayCutoffHistory.businessDayCutoff })
        .from(propertyBusinessDayCutoffHistory)
        .where(and(
          eq(propertyBusinessDayCutoffHistory.propertyId, query.propertyId),
          lte(propertyBusinessDayCutoffHistory.effectiveFrom, query.date),
        ))
        .orderBy(desc(propertyBusinessDayCutoffHistory.effectiveFrom), desc(propertyBusinessDayCutoffHistory.createdAt))
        .limit(1);

      const movements = await tx.select({
        id: folioEntries.id,
        type: folioEntries.type,
        amountMinor: folioEntries.amountMinor,
        paymentMethod: folioEntries.paymentMethod,
        businessDayCutoff: folioEntries.businessDayCutoff,
        description: folioEntries.description,
        createdAt: folioEntries.createdAt,
        createdByName: users.name,
        bookingId: bookings.id,
        confirmationCode: bookings.confirmationCode,
        primaryGuestFirstName: bookingGuests.firstName,
        primaryGuestLastName: bookingGuests.lastName,
      }).from(folioEntries)
        .innerJoin(folios, eq(folios.id, folioEntries.folioId))
        .innerJoin(bookings, eq(bookings.id, folios.bookingId))
        .innerJoin(users, eq(users.id, folioEntries.createdBy))
        .leftJoin(bookingGuests, and(
          eq(bookingGuests.bookingId, bookings.id),
          eq(bookingGuests.isPrimary, true),
        ))
        .where(and(
        eq(folioEntries.propertyId, query.propertyId),
        inArray(folioEntries.type, ["payment", "refund"]),
        eq(folioEntries.businessDate, query.date),
        )).orderBy(desc(folioEntries.createdAt), desc(folioEntries.id));
      const totals = getDailyCashTotals(movements.map((movement) => ({
        ...movement,
        // The query's type filter guarantees that only actual money movements reach the cashier calculation.
        type: movement.type as "payment" | "refund",
      })));

      return {
        businessDate: query.date,
        businessDayCutoff: historicalCutoff?.businessDayCutoff ?? movements[0]?.businessDayCutoff ?? property.businessDayCutoff,
        timezone: property.timezone,
        currency: property.currency,
        totalPaymentsMinor: totals.totalPaymentsMinor.toString(),
        totalRefundsMinor: totals.totalRefundsMinor.toString(),
        netCollectedMinor: totals.netCollectedMinor.toString(),
        methods: totals.methods.map((method) => ({
          method: method.method,
          paymentsMinor: method.paymentsMinor.toString(),
          refundsMinor: method.refundsMinor.toString(),
          netMinor: method.netMinor.toString(),
        })),
        movements: movements.map((movement) => ({
          id: movement.id,
          bookingId: movement.bookingId,
          confirmationCode: movement.confirmationCode,
          primaryGuestName: movement.primaryGuestFirstName && movement.primaryGuestLastName
            ? `${movement.primaryGuestFirstName} ${movement.primaryGuestLastName}`
            : null,
          type: movement.type as "payment" | "refund",
          amountMinor: movement.amountMinor.toString(),
          paymentMethod: normalizeCashierPaymentMethod(movement.paymentMethod),
          description: movement.description,
          createdByName: movement.createdByName,
          createdAt: movement.createdAt.toISOString(),
        })),
      };
    });

    return sendData(request, result);
  });
};

export default cashierRoutes;
