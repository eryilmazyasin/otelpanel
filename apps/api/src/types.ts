import type { Role } from "@otelpanel/contracts";
import type { Database } from "@otelpanel/db";

export type AuthContext = {
  userId: string;
  tenantId: string;
  propertyId: string;
  role: Role;
};

export type AccessTokenPayload = AuthContext & {
  sub: string;
  type: "access";
  sessionVersion: number;
};

export type AppConfig = {
  NODE_ENV: "development" | "test" | "production";
  API_HOST: string;
  API_PORT: number;
  DATABASE_URL: string;
  DATABASE_ADMIN_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  PII_ENCRYPTION_KEY: string;
  INTEGRATION_CREDENTIAL_ENCRYPTION_KEY: string;
  ACCESS_TOKEN_TTL: string;
  REFRESH_TOKEN_TTL_DAYS: number;
  PANEL_ORIGIN: string;
  LANDING_ORIGIN: string;
  TGA_TEST_API_URL: string;
  TGA_REQUEST_TIMEOUT_MS: number;
};

declare module "fastify" {
  interface FastifyInstance {
    config: AppConfig;
    db: Database;
    authDb: Database;
    authenticate: (request: FastifyRequest) => Promise<void>;
  }

  interface FastifyRequest {
    auth: AuthContext;
  }

  interface FastifyContextConfig {
    allowPasswordChangeRequired?: boolean;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}
