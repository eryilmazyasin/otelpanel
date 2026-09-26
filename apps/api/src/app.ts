import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify, { type FastifyRequest } from "fastify";
import { serializerCompiler, validatorCompiler, jsonSchemaTransform } from "fastify-type-provider-zod";
import { sql } from "drizzle-orm";

import { createDatabase } from "@otelpanel/db";

import { loadConfig } from "./config.js";
import { errorHandler, sendData } from "./lib/api-error.js";
import authPlugin from "./plugins/auth.js";
import auditRoutes from "./routes/audit.js";
import authRoutes from "./routes/auth.js";
import bookingRoutes from "./routes/bookings.js";
import cashierRoutes from "./routes/cashier.js";
import customerRoutes from "./routes/customers.js";
import demoRequestRoutes from "./routes/demo-requests.js";
import folioRoutes from "./routes/folios.js";
import propertyRoutes from "./routes/properties.js";
import reportRoutes from "./routes/reports.js";
import roomRoutes from "./routes/rooms.js";

export const buildApp = async () => {
  const config = loadConfig();
  const appDatabase = createDatabase(config.DATABASE_URL);
  const authDatabase = createDatabase(config.DATABASE_ADMIN_URL);
  const app = Fastify({
    bodyLimit: 1_048_576,
    connectionTimeout: 10_000,
    requestTimeout: 30_000,
    keepAliveTimeout: 5_000,
    logger:
      config.NODE_ENV === "test"
        ? false
        : {
            level: config.NODE_ENV === "production" ? "info" : "debug",
            redact: {
              paths: [
                "req.headers.authorization",
                "req.headers.cookie",
                "res.headers.set-cookie",
                "password",
                "identityNumber",
                "phone",
                "email",
              ],
              censor: "[REDACTED]",
            },
          },
    trustProxy: true,
    requestIdHeader: "x-request-id",
  });

  app.decorate("config", config);
  app.decorate("db", appDatabase.db);
  app.decorate("authDb", authDatabase.db);
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(errorHandler);
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    reply.header("Cross-Origin-Resource-Policy", "same-site");
    if (config.NODE_ENV === "production") {
      reply.header("Strict-Transport-Security", "max-age=31536000");
      reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    }
    return payload;
  });

  await app.register(cors, {
    // Only the public lead endpoint is callable from the marketing site.
    delegator: async (request: FastifyRequest) => {
      const isDemoRequest = request.url.split("?")[0] === "/v1/demo-requests";
      return {
        origin: isDemoRequest ? [config.PANEL_ORIGIN, config.LANDING_ORIGIN] : config.PANEL_ORIGIN,
        credentials: !isDemoRequest,
        methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      };
    },
  });
  await app.register(rateLimit, { max: 120, timeWindow: "1 minute" });
  if (config.NODE_ENV !== "production") {
    await app.register(swagger, {
      openapi: {
        info: { title: "OtelPanel API", version: "0.1.0" },
        servers: [{ url: "/v1" }],
      },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }
  await app.register(authPlugin);

  app.get("/health/live", async (request) => sendData(request, { status: "ok" }));
  app.get("/health/ready", async (request) => {
    await appDatabase.db.execute(sql`select 1`);
    await authDatabase.db.execute(sql`select 1`);
    return sendData(request, { status: "ready" });
  });

  await app.register(authRoutes, { prefix: "/v1/auth" });
  await app.register(demoRequestRoutes, { prefix: "/v1" });
  await app.register(auditRoutes, { prefix: "/v1" });
  await app.register(roomRoutes, { prefix: "/v1" });
  await app.register(bookingRoutes, { prefix: "/v1" });
  await app.register(cashierRoutes, { prefix: "/v1" });
  await app.register(customerRoutes, { prefix: "/v1" });
  await app.register(folioRoutes, { prefix: "/v1" });
  await app.register(propertyRoutes, { prefix: "/v1" });
  await app.register(reportRoutes, { prefix: "/v1" });

  app.addHook("onClose", async () => {
    await Promise.all([appDatabase.client.end(), authDatabase.client.end()]);
  });

  return app;
};
