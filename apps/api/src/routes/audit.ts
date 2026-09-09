import { and, desc, eq } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { auditLogEntrySchema, uuidSchema } from "@otelpanel/contracts";
import { auditLogs, users, withTenant } from "@otelpanel/db";

import { sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";

const auditRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/properties/:propertyId/activity", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const entries = await withTenant(app.db, request.auth, (tx) => tx.select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      actorName: users.name,
      createdAt: auditLogs.createdAt,
    }).from(auditLogs)
      .innerJoin(users, eq(users.id, auditLogs.actorUserId))
      .where(and(
        eq(auditLogs.tenantId, request.auth.tenantId),
        eq(auditLogs.propertyId, propertyId),
      ))
      .orderBy(desc(auditLogs.createdAt))
      .limit(50));
    return sendData(request, auditLogEntrySchema.array().parse(entries.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    }))));
  });
};

export default auditRoutes;
