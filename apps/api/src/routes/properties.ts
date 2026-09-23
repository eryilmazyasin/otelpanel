import { hash } from "@node-rs/argon2";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { createPropertyMemberSchema, getCalendarDateInTimeZone, propertyMemberSchema, propertyOperationsSettingsSchema, propertyTgaCredentialStatusSchema, propertyTgaSettingsSchema, resetPropertyMemberPasswordSchema, updatePropertyMemberSchema, updatePropertyOperationsSchema, updatePropertyTgaCredentialSchema, updatePropertyTgaSettingsSchema, uuidSchema } from "@otelpanel/contracts";
import { auditLogs, properties, propertyBusinessDayCutoffHistory, propertyMemberships, propertyTgaCredentials, propertyTgaSettings, refreshSessions, tenantMemberships, users, withTenant } from "@otelpanel/db";

import { AppError, sendData } from "../lib/api-error.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";
import { encryptSensitiveValue } from "../lib/security.js";

const propertyRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/properties/:propertyId/members", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const members = await withTenant(app.db, request.auth, (tx) => tx.select({
      userId: users.id,
      name: users.name,
      username: users.username,
      role: propertyMemberships.role,
      isActive: sql<boolean>`${users.isActive} and ${propertyMemberships.isActive}`,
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
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`property-member-username:${input.username}`}, 0))`);
      const [existingUser] = await tx.select({ id: users.id }).from(users)
        .where(sql`lower(${users.username}) = ${input.username}`)
        .limit(1);
      if (existingUser) throw new AppError(409, "CONFLICT", "Bu kullanıcı adı kullanılıyor. Farklı bir kullanıcı adı girin.");

      const [createdUser] = await tx.insert(users).values({
        name: input.name,
        username: input.username,
        passwordHash,
        mustChangePassword: true,
      }).returning({ id: users.id, name: users.name, username: users.username, isActive: users.isActive });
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

  app.patch("/properties/:propertyId/members/:userId", async (request) => {
    requireRoles(request, ["owner"]);
    const params = request.params as { propertyId: string; userId: string };
    const propertyId = uuidSchema.parse(params.propertyId);
    const userId = uuidSchema.parse(params.userId);
    requireProperty(request, propertyId);
    const input = updatePropertyMemberSchema.parse(request.body);
    const member = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select({
        userId: users.id,
        name: users.name,
        username: users.username,
        userIsActive: users.isActive,
        role: propertyMemberships.role,
        membershipIsActive: propertyMemberships.isActive,
      }).from(propertyMemberships)
        .innerJoin(users, eq(users.id, propertyMemberships.userId))
        .where(and(
          eq(propertyMemberships.tenantId, request.auth.tenantId),
          eq(propertyMemberships.propertyId, propertyId),
          eq(propertyMemberships.userId, userId),
        ))
        .limit(1);
      if (!current) throw new AppError(404, "NOT_FOUND", "Tesis kullanıcısı bulunamadı.");
      if (current.role === "owner") throw new AppError(409, "CONFLICT", "İşletme sahibinin rolü veya tesis erişimi bu ekrandan değiştirilemez.");

      const changedAt = new Date();
      const [updated] = await tx.update(propertyMemberships).set({
        ...(input.role ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: changedAt,
      }).where(and(
        eq(propertyMemberships.tenantId, request.auth.tenantId),
        eq(propertyMemberships.propertyId, propertyId),
        eq(propertyMemberships.userId, userId),
      )).returning({ role: propertyMemberships.role, isActive: propertyMemberships.isActive });
      if (!updated) throw new AppError(404, "NOT_FOUND", "Tesis kullanıcısı bulunamadı.");

      if (input.isActive === false) {
        await tx.update(refreshSessions).set({ revokedAt: changedAt }).where(and(
          eq(refreshSessions.tenantId, request.auth.tenantId),
          eq(refreshSessions.propertyId, propertyId),
          eq(refreshSessions.userId, userId),
          isNull(refreshSessions.revokedAt),
        ));
      }
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId,
        actorUserId: request.auth.userId,
        action: input.role ? "property_member.role_updated" : input.isActive ? "property_member.activated" : "property_member.deactivated",
        entityType: "user",
        entityId: userId,
        metadata: {
          previousRole: current.role,
          role: updated.role,
          previousIsActive: current.membershipIsActive,
          isActive: updated.isActive,
        },
      });
      return propertyMemberSchema.parse({
        userId: current.userId,
        name: current.name,
        username: current.username,
        role: updated.role,
        isActive: current.userIsActive && updated.isActive,
      });
    });
    return sendData(request, member);
  });

  app.patch("/properties/:propertyId/members/:userId/password", async (request, reply) => {
    requireRoles(request, ["owner"]);
    const params = request.params as { propertyId: string; userId: string };
    const propertyId = uuidSchema.parse(params.propertyId);
    const userId = uuidSchema.parse(params.userId);
    requireProperty(request, propertyId);
    const input = resetPropertyMemberPasswordSchema.parse(request.body);
    const passwordHash = await hash(input.newPassword);

    await withTenant(app.db, request.auth, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`user-password:${userId}`}, 0))`);
      const [member] = await tx.select({ role: propertyMemberships.role }).from(propertyMemberships)
        .innerJoin(users, eq(users.id, propertyMemberships.userId))
        .where(and(
          eq(propertyMemberships.tenantId, request.auth.tenantId),
          eq(propertyMemberships.propertyId, propertyId),
          eq(propertyMemberships.userId, userId),
        ))
        .limit(1);
      if (!member) throw new AppError(404, "NOT_FOUND", "Tesis kullanıcısı bulunamadı.");
      if (member.role === "owner") throw new AppError(409, "CONFLICT", "İşletme sahibi parolasını Hesabım ekranından değiştirmelidir.");

      const changedAt = new Date();
      await tx.update(users).set({
        passwordHash,
        mustChangePassword: true,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: changedAt,
      }).where(eq(users.id, userId));
      // Parola kullanıcı hesabına ait olduğundan diğer tesislerdeki oturumlar da geçersizleştirilir.
      await tx.update(refreshSessions).set({ revokedAt: changedAt }).where(and(
        eq(refreshSessions.userId, userId),
        isNull(refreshSessions.revokedAt),
      ));
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId,
        actorUserId: request.auth.userId,
        action: "property_member.password_reset",
        entityType: "user",
        entityId: userId,
      });
    });
    return reply.status(204).send();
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

  app.get("/properties/:propertyId/tga-settings", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const [settings] = await withTenant(app.db, request.auth, (tx) => tx.select().from(propertyTgaSettings).where(and(
      eq(propertyTgaSettings.tenantId, request.auth.tenantId), eq(propertyTgaSettings.propertyId, propertyId),
    )).limit(1));
    return sendData(request, propertyTgaSettingsSchema.parse(settings ?? { propertyId, facilityId: null, provinceCode: null, districtCode: null, officialRoomCount: null, officialBedCount: null, isEnabled: false }));
  });

  app.patch("/properties/:propertyId/tga-settings", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const input = updatePropertyTgaSettingsSchema.parse(request.body);
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select().from(propertyTgaSettings).where(and(
        eq(propertyTgaSettings.tenantId, request.auth.tenantId), eq(propertyTgaSettings.propertyId, propertyId),
      )).limit(1);
      const values = {
        tenantId: request.auth.tenantId, propertyId,
        facilityId: input.facilityId !== undefined ? input.facilityId : current?.facilityId ?? null,
        provinceCode: input.provinceCode !== undefined ? input.provinceCode : current?.provinceCode ?? null,
        districtCode: input.districtCode !== undefined ? input.districtCode : current?.districtCode ?? null,
        officialRoomCount: input.officialRoomCount !== undefined ? input.officialRoomCount : current?.officialRoomCount ?? null,
        officialBedCount: input.officialBedCount !== undefined ? input.officialBedCount : current?.officialBedCount ?? null,
        isEnabled: input.isEnabled,
        updatedAt: new Date(),
      };
      const [saved] = current
        ? await tx.update(propertyTgaSettings).set(values).where(and(eq(propertyTgaSettings.tenantId, request.auth.tenantId), eq(propertyTgaSettings.propertyId, propertyId))).returning()
        : await tx.insert(propertyTgaSettings).values(values).returning();
      if (!saved) throw new AppError(500, "INTERNAL_ERROR", "TGA ayarları kaydedilemedi.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId, actorUserId: request.auth.userId, action: "property.tga_settings_updated", entityType: "property", entityId: propertyId, metadata: { isEnabled: saved.isEnabled } });
      return propertyTgaSettingsSchema.parse(saved);
    });
    return sendData(request, result);
  });

  app.get("/properties/:propertyId/tga-test-credential", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const [credential] = await withTenant(app.db, request.auth, (tx) => tx.select({ credentialVersion: propertyTgaCredentials.credentialVersion }).from(propertyTgaCredentials).where(and(eq(propertyTgaCredentials.tenantId, request.auth.tenantId), eq(propertyTgaCredentials.propertyId, propertyId), eq(propertyTgaCredentials.environment, "test"))).limit(1));
    return sendData(request, propertyTgaCredentialStatusSchema.parse({ propertyId, environment: "test", configured: Boolean(credential), credentialVersion: credential?.credentialVersion ?? null }));
  });

  app.put("/properties/:propertyId/tga-test-credential", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    const input = updatePropertyTgaCredentialSchema.parse(request.body);
    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [current] = await tx.select({ id: propertyTgaCredentials.id, credentialVersion: propertyTgaCredentials.credentialVersion }).from(propertyTgaCredentials).where(and(eq(propertyTgaCredentials.tenantId, request.auth.tenantId), eq(propertyTgaCredentials.propertyId, propertyId), eq(propertyTgaCredentials.environment, "test"))).limit(1);
      const version = (current?.credentialVersion ?? 0) + 1;
      const aad = `tga:${request.auth.tenantId}:${propertyId}:test`;
      const values = { apiKeyCiphertext: encryptSensitiveValue(input.apiKey, request.server.config.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY, aad), credentialVersion: version, updatedBy: request.auth.userId, updatedAt: new Date() };
      const [saved] = current
        ? await tx.update(propertyTgaCredentials).set(values).where(eq(propertyTgaCredentials.id, current.id)).returning({ credentialVersion: propertyTgaCredentials.credentialVersion })
        : await tx.insert(propertyTgaCredentials).values({ tenantId: request.auth.tenantId, propertyId, environment: "test", ...values, createdBy: request.auth.userId }).returning({ credentialVersion: propertyTgaCredentials.credentialVersion });
      if (!saved) throw new AppError(500, "INTERNAL_ERROR", "TGA test anahtarı kaydedilemedi.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId, actorUserId: request.auth.userId, action: current ? "property.tga_test_credential_rotated" : "property.tga_test_credential_created", entityType: "property_tga_credential", entityId: propertyId, metadata: { environment: "test", credentialVersion: saved.credentialVersion } });
      return propertyTgaCredentialStatusSchema.parse({ propertyId, environment: "test", configured: true, credentialVersion: saved.credentialVersion });
    });
    return sendData(request, result);
  });

  app.delete("/properties/:propertyId/tga-test-credential", async (request) => {
    requireRoles(request, ["owner"]);
    const propertyId = uuidSchema.parse((request.params as { propertyId: string }).propertyId);
    requireProperty(request, propertyId);
    await withTenant(app.db, request.auth, async (tx) => {
      const deleted = await tx.delete(propertyTgaCredentials).where(and(eq(propertyTgaCredentials.tenantId, request.auth.tenantId), eq(propertyTgaCredentials.propertyId, propertyId), eq(propertyTgaCredentials.environment, "test"))).returning({ id: propertyTgaCredentials.id });
      if (deleted.length > 0) await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId, actorUserId: request.auth.userId, action: "property.tga_test_credential_cleared", entityType: "property_tga_credential", entityId: propertyId, metadata: { environment: "test" } });
    });
    return sendData(request, { propertyId, environment: "test", configured: false, credentialVersion: null });
  });
};

export default propertyRoutes;
