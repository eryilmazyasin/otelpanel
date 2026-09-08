import { hash } from "@node-rs/argon2";
import { and, eq, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { createPropertyMemberSchema, getCalendarDateInTimeZone, propertyMemberSchema, propertyOperationsSettingsSchema, updatePropertyOperationsSchema, uuidSchema } from "@otelpanel/contracts";
import { auditLogs, properties, propertyBusinessDayCutoffHistory, propertyMemberships, tenantMemberships, users, withTenant } from "@otelpanel/db";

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

  app.post("/properties/:propertyId/members", async (request, reply) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const input = createPropertyMemberSchema.parse(request.body);
    const passwordHash = await hash(input.password);
    const member = await withTenant(app.db, request.auth, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`property-member-email:${input.email}`}, 0))`);
      const [existingUser] = await tx.select({ id: users.id }).from(users)
        .where(sql`lower(${users.email}) = ${input.email}`)
        .limit(1);
      if (existingUser) throw new AppError(409, "CONFLICT", "Bu e-posta adresi kullanılamıyor. Farklı bir e-posta adresi girin.");

      const [createdUser] = await tx.insert(users).values({
        name: input.name,
        email: input.email,
        passwordHash,
      }).returning({ id: users.id, name: users.name, email: users.email, isActive: users.isActive });
      if (!createdUser) throw new AppError(500, "INTERNAL_ERROR", "Kullanıcı hesabı oluşturulamadı.");

      await tx.insert(tenantMemberships).values({
        tenantId: request.auth.tenantId,
        userId: createdUser.id,
        role: input.role,
      });
      await tx.insert(propertyMemberships).values({
        tenantId: request.auth.tenantId,
        propertyId,
        userId: createdUser.id,
        role: input.role,
      });
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId,
        actorUserId: request.auth.userId,
        action: "property_member.created",
        entityType: "user",
        entityId: createdUser.id,
        metadata: { role: input.role },
      });
      return propertyMemberSchema.parse({ ...createdUser, userId: createdUser.id, role: input.role });
    });
    return reply.status(201).send(sendData(request, member));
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
