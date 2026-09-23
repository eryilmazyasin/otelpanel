import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import { and, eq, gt, isNull } from "drizzle-orm";
import fp from "fastify-plugin";
import type { FastifyInstance, FastifyReply } from "fastify";

import { properties, propertyMemberships, refreshSessions, tenants, users } from "@otelpanel/db";

import { AppError } from "../lib/api-error.js";
import { createRefreshToken, hashToken } from "../lib/security.js";
import type { AccessTokenPayload, AuthContext } from "../types.js";

const refreshCookieName = "otelpanel_refresh";

export const createAccessToken = (app: FastifyInstance, auth: AuthContext, sessionVersion: number) =>
  app.jwt.sign({ ...auth, sub: auth.userId, type: "access", sessionVersion }, { expiresIn: app.config.ACCESS_TOKEN_TTL });

export const issueRefreshSession = async (app: FastifyInstance, auth: AuthContext) => {
  const token = createRefreshToken();
  const expiresAt = new Date(Date.now() + app.config.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  await app.authDb.insert(refreshSessions).values({
    userId: auth.userId,
    tenantId: auth.tenantId,
    propertyId: auth.propertyId,
    tokenHash: hashToken(token, app.config.JWT_REFRESH_SECRET),
    expiresAt,
  });
  return { token, expiresAt };
};

export const setRefreshCookie = (reply: FastifyReply, token: string, expiresAt: Date, secure: boolean) => {
  reply.setCookie(refreshCookieName, token, {
    path: "/v1/auth",
    httpOnly: true,
    secure,
    sameSite: "lax",
    expires: expiresAt,
  });
};

export const clearRefreshCookie = (reply: FastifyReply) => {
  reply.clearCookie(refreshCookieName, { path: "/v1/auth" });
};

export const findRefreshSession = async (app: FastifyInstance, token: string) => {
  const [session] = await app.authDb
    .select({
      sessionId: refreshSessions.id,
      userId: users.id,
      userName: users.name,
      username: users.username,
      sessionVersion: users.sessionVersion,
      mustChangePassword: users.mustChangePassword,
      tenantId: tenants.id,
      tenantName: tenants.name,
      propertyId: properties.id,
      propertyName: properties.name,
      timezone: properties.timezone,
      businessDayCutoff: properties.businessDayCutoff,
      currency: properties.currency,
      role: propertyMemberships.role,
    })
    .from(refreshSessions)
    .innerJoin(users, eq(users.id, refreshSessions.userId))
    .innerJoin(tenants, eq(tenants.id, refreshSessions.tenantId))
    .innerJoin(properties, eq(properties.id, refreshSessions.propertyId))
    .innerJoin(propertyMemberships, and(
      eq(propertyMemberships.userId, refreshSessions.userId),
      eq(propertyMemberships.propertyId, refreshSessions.propertyId),
    ))
    .where(and(
      eq(refreshSessions.tokenHash, hashToken(token, app.config.JWT_REFRESH_SECRET)),
      isNull(refreshSessions.revokedAt),
      gt(refreshSessions.expiresAt, new Date()),
      eq(users.isActive, true),
      eq(tenants.isActive, true),
      eq(properties.isActive, true),
      eq(propertyMemberships.isActive, true),
    ))
    .limit(1);
  return session;
};

async function authPlugin(app: FastifyInstance) {
  await app.register(cookie);
  await app.register(jwt, { secret: app.config.JWT_ACCESS_SECRET });

  app.decorateRequest("auth");
  app.decorate("authenticate", async (request: import("fastify").FastifyRequest) => {
    try {
      const payload = await request.jwtVerify<AccessTokenPayload>();
      if (payload.type !== "access") throw new Error("Wrong token type");
      const [membership] = await app.authDb.select({ role: propertyMemberships.role, sessionVersion: users.sessionVersion, mustChangePassword: users.mustChangePassword })
        .from(propertyMemberships)
        .innerJoin(users, eq(users.id, propertyMemberships.userId))
        .innerJoin(tenants, eq(tenants.id, propertyMemberships.tenantId))
        .innerJoin(properties, eq(properties.id, propertyMemberships.propertyId))
        .where(and(
          eq(propertyMemberships.userId, payload.userId),
          eq(propertyMemberships.tenantId, payload.tenantId),
          eq(propertyMemberships.propertyId, payload.propertyId),
          eq(propertyMemberships.isActive, true),
          eq(users.isActive, true),
          eq(tenants.isActive, true),
          eq(properties.isActive, true),
        ))
        .limit(1);
      if (!membership) throw new Error("Inactive membership");
      if (membership.sessionVersion !== payload.sessionVersion) throw new Error("Expired session version");
      if (membership.mustChangePassword && !request.routeOptions.config.allowPasswordChangeRequired) {
        throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Devam etmek için önce geçici parolanızı değiştirmelisiniz.");
      }
      request.auth = {
        userId: payload.userId,
        tenantId: payload.tenantId,
        propertyId: payload.propertyId,
        role: membership.role,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(401, "AUTHENTICATION_REQUIRED", "Oturumunuz geçersiz veya süresi dolmuş.");
    }
  });
}

export default fp(authPlugin, { name: "auth" });
export { refreshCookieName };
