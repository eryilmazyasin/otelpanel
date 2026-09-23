import { hash, verify } from "@node-rs/argon2";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import { changePasswordSchema, loginSchema } from "@otelpanel/contracts";
import { auditLogs, properties, propertyMemberships, refreshSessions, tenants, users } from "@otelpanel/db";

import { AppError, sendData } from "../lib/api-error.js";
import {
  clearRefreshCookie,
  createAccessToken,
  findRefreshSession,
  issueRefreshSession,
  refreshCookieName,
  setRefreshCookie,
} from "../plugins/auth.js";
import type { AuthContext } from "../types.js";

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/login", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const [account] = await app.authDb
      .select({
        userId: users.id,
        userName: users.name,
        username: users.username,
        passwordHash: users.passwordHash,
        mustChangePassword: users.mustChangePassword,
        sessionVersion: users.sessionVersion,
        tenantId: tenants.id,
        tenantName: tenants.name,
        propertyId: properties.id,
        propertyName: properties.name,
        timezone: properties.timezone,
        businessDayCutoff: properties.businessDayCutoff,
        currency: properties.currency,
        role: propertyMemberships.role,
      })
      .from(users)
      .innerJoin(propertyMemberships, eq(propertyMemberships.userId, users.id))
      .innerJoin(tenants, eq(tenants.id, propertyMemberships.tenantId))
      .innerJoin(properties, eq(properties.id, propertyMemberships.propertyId))
      .where(and(sql`lower(${users.username}) = ${input.username}`, eq(users.isActive, true), eq(tenants.isActive, true), eq(properties.isActive, true), eq(propertyMemberships.isActive, true)))
      .limit(1);

    if (!account || !(await verify(account.passwordHash, input.password))) {
      throw new AppError(401, "AUTHENTICATION_REQUIRED", "Kullanıcı adı veya parola hatalı.");
    }

    const auth: AuthContext = {
      userId: account.userId,
      tenantId: account.tenantId,
      propertyId: account.propertyId,
      role: account.role,
    };
    const refresh = await issueRefreshSession(app, auth);
    setRefreshCookie(reply, refresh.token, refresh.expiresAt, app.config.NODE_ENV === "production");

    return sendData(request, {
      user: { id: account.userId, name: account.userName, username: account.username },
      tenant: { id: account.tenantId, name: account.tenantName },
      property: {
        id: account.propertyId,
        name: account.propertyName,
        timezone: account.timezone,
        businessDayCutoff: account.businessDayCutoff,
        currency: account.currency,
      },
      role: account.role,
      mustChangePassword: account.mustChangePassword,
      accessToken: createAccessToken(app, auth, account.sessionVersion),
    });
  });

  app.post("/refresh", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    const token = request.cookies[refreshCookieName];
    if (!token) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Yenileme oturumu bulunamadı.");

    const session = await findRefreshSession(app, token);
    if (!session) {
      clearRefreshCookie(reply);
      throw new AppError(401, "AUTHENTICATION_REQUIRED", "Yenileme oturumu geçersiz.");
    }

    await app.authDb.update(refreshSessions).set({ revokedAt: new Date() }).where(and(eq(refreshSessions.id, session.sessionId), isNull(refreshSessions.revokedAt)));
    const auth: AuthContext = {
      userId: session.userId,
      tenantId: session.tenantId,
      propertyId: session.propertyId,
      role: session.role,
    };
    const refresh = await issueRefreshSession(app, auth);
    setRefreshCookie(reply, refresh.token, refresh.expiresAt, app.config.NODE_ENV === "production");

    return sendData(request, {
      user: { id: session.userId, name: session.userName, username: session.username },
      tenant: { id: session.tenantId, name: session.tenantName },
      property: {
        id: session.propertyId,
        name: session.propertyName,
        timezone: session.timezone,
        businessDayCutoff: session.businessDayCutoff,
        currency: session.currency,
      },
      role: session.role,
      mustChangePassword: session.mustChangePassword,
      accessToken: createAccessToken(app, auth, session.sessionVersion),
    });
  });

  app.patch("/password", { preHandler: app.authenticate, config: { rateLimit: { max: 5, timeWindow: "1 minute" }, allowPasswordChangeRequired: true } }, async (request, reply) => {
    const input = changePasswordSchema.parse(request.body);
    await app.authDb.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`user-password:${request.auth.userId}`}, 0))`);
      const [account] = await tx.select({ passwordHash: users.passwordHash }).from(users)
        .where(and(eq(users.id, request.auth.userId), eq(users.isActive, true)))
        .limit(1);
      if (!account || !(await verify(account.passwordHash, input.currentPassword))) {
        throw new AppError(400, "VALIDATION_ERROR", "Mevcut parola hatalı.");
      }

      const passwordHash = await hash(input.newPassword);
      const changedAt = new Date();
      await tx.update(users).set({
        passwordHash,
        mustChangePassword: false,
        sessionVersion: sql`${users.sessionVersion} + 1`,
        updatedAt: changedAt,
      }).where(eq(users.id, request.auth.userId));
      await tx.update(refreshSessions).set({ revokedAt: changedAt }).where(and(
        eq(refreshSessions.userId, request.auth.userId),
        isNull(refreshSessions.revokedAt),
      ));
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: request.auth.propertyId,
        actorUserId: request.auth.userId,
        action: "user.password_changed",
        entityType: "user",
        entityId: request.auth.userId,
      });
    });
    clearRefreshCookie(reply);
    return reply.status(204).send();
  });

  app.post("/logout", async (request, reply) => {
    const token = request.cookies[refreshCookieName];
    if (token) {
      const session = await findRefreshSession(app, token);
      if (session) await app.authDb.update(refreshSessions).set({ revokedAt: new Date() }).where(eq(refreshSessions.id, session.sessionId));
    }
    clearRefreshCookie(reply);
    return reply.status(204).send();
  });
};

export default authRoutes;
