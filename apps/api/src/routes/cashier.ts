import { and, eq, gte, inArray, lt } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { dailyCashSummaryQuerySchema, getBusinessDayWindow } from "@otelpanel/contracts";
import { folioEntries, properties, withTenant } from "@otelpanel/db";

import { getDailyCashTotals } from "../domain/daily-cash-summary.js";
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

      const window = getBusinessDayWindow(query.date, property.timezone, property.businessDayCutoff);
      const movements = await tx.select({
        type: folioEntries.type,
        amountMinor: folioEntries.amountMinor,
        paymentMethod: folioEntries.paymentMethod,
      }).from(folioEntries).where(and(
        eq(folioEntries.propertyId, query.propertyId),
        inArray(folioEntries.type, ["payment", "refund"]),
        gte(folioEntries.createdAt, window.start),
        lt(folioEntries.createdAt, window.end),
      ));
      const totals = getDailyCashTotals(movements.map((movement) => ({
        ...movement,
        // The query's type filter guarantees that only actual money movements reach the cashier calculation.
        type: movement.type as "payment" | "refund",
      })));

      return {
        businessDate: query.date,
        businessDayCutoff: property.businessDayCutoff,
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
      };
    });

    return sendData(request, result);
  });
};

export default cashierRoutes;
