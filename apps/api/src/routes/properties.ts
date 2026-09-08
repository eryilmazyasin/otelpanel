import { and, eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { getCalendarDateInTimeZone, propertyMemberSchema, propertyOperationsSettingsSchema, updatePropertyOperationsSchema, uuidSchema } from "@otelpanel/contracts";
import { auditLogs, properties, propertyBusinessDayCutoffHistory, propertyMemberships, users, withTenant } from "@otelpanel/db";

import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const propertyRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/properties/:propertyId/members", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const members = await withTenant(app.db, request.auth, (tx) => tx.select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: propertyMemberships.role,
      isActive: users.isActive,
    }).from(propertyMemberships)
      .innerJoin(users, eq(users.id, propertyMemberships.userId))
      .where(and(
        eq(propertyMemberships.tenantId, request.auth.tenantId),
        eq(propertyMemberships.propertyId, propertyId),
      ))
      .orderBy(users.name));
    return sendData(request, propertyMemberSchema.array().parse(members));
  });

  app.patch("/properties/:propertyId/operations", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const input = updatePropertyOperationsSchema.parse(request.body);
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select({ businessDayCutoff: properties.businessDayCutoff, timezone: properties.timezone }).from(properties).where(and(
        eq(properties.id, propertyId),
        eq(properties.tenantId, request.auth.tenantId),
      )).limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");

      const businessDayCutoff = `${input.businessDayCutoff}:00`;
      if (businessDayCutoff === current.businessDayCutoff) {
        return propertyOperationsSettingsSchema.parse({ propertyId, businessDayCutoff });
      }
      const changedAt = new Date();
      const [updated] = await tx.update(properties).set({
        businessDayCutoff,
        updatedAt: changedAt,
      }).where(and(
        eq(properties.id, propertyId),
        eq(properties.tenantId, request.auth.tenantId),
      )).returning({ propertyId: properties.id, businessDayCutoff: properties.businessDayCutoff });
      if (!updated) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");

      await tx.insert(propertyBusinessDayCutoffHistory).values({
        tenantId: request.auth.tenantId,
        propertyId,
        businessDayCutoff: updated.businessDayCutoff,
        effectiveFrom: getCalendarDateInTimeZone(changedAt, current.timezone),
        changedBy: request.auth.userId,
        createdAt: changedAt,
      });
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId,
        actorUserId: request.auth.userId,
        action: "property.operations_updated",
        entityType: "property",
        entityId: propertyId,
        metadata: {
          previousBusinessDayCutoff: current.businessDayCutoff,
          businessDayCutoff: updated.businessDayCutoff,
        },
      });
      return propertyOperationsSettingsSchema.parse(updated);
    });
    return sendData(request, result);
  });
};

export default propertyRoutes;
