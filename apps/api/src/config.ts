import { z } from "zod";

import type { AppConfig } from "./types.js";

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  DATABASE_ADMIN_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  PII_ENCRYPTION_KEY: z.string().min(32),
  INTEGRATION_CREDENTIAL_ENCRYPTION_KEY: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  PANEL_ORIGIN: z.url().default("http://localhost:5173"),
  LANDING_ORIGIN: z.url().default("http://localhost:5174"),
  TGA_TEST_API_URL: z.url().default("https://test-tesis-entegrasyon.tga.gov.tr/tesis-aylik-rapor/"),
  TGA_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
});

const environmentWithDevelopmentFallback = z.preprocess((value) => {
  if (!value || typeof value !== "object") return value;

  const environment = value as Record<string, unknown>;
  const nodeEnv = environment.NODE_ENV ?? "development";
  const integrationKey = environment.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY;

  // Local development and tests can reuse the existing encryption key so an
  // older .env file remains bootable. Production must configure a separate key.
  if (nodeEnv !== "production" && (!integrationKey || integrationKey === "")) {
    return { ...environment, INTEGRATION_CREDENTIAL_ENCRYPTION_KEY: environment.PII_ENCRYPTION_KEY };
  }

  return value;
}, environmentSchema);

export const loadConfig = (): AppConfig => environmentWithDevelopmentFallback.parse(process.env);
