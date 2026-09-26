import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApp } from "./app.js";

const configureEnvironment = () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "postgres://otelpanel:otelpanel@127.0.0.1:1/otelpanel_test");
  vi.stubEnv("DATABASE_ADMIN_URL", "postgres://otelpanel:otelpanel@127.0.0.1:1/otelpanel_test");
  vi.stubEnv("JWT_ACCESS_SECRET", "test-access-secret-with-at-least-32-characters");
  vi.stubEnv("JWT_REFRESH_SECRET", "test-refresh-secret-with-at-least-32-characters");
  vi.stubEnv("PII_ENCRYPTION_KEY", "test-pii-encryption-key-with-32-characters");
  vi.stubEnv("INTEGRATION_CREDENTIAL_ENCRYPTION_KEY", "test-integration-key-with-32-characters");
  vi.stubEnv("PANEL_ORIGIN", "https://app.example.test");
  vi.stubEnv("LANDING_ORIGIN", "https://www.example.test");
};

afterEach(() => vi.unstubAllEnvs());

describe("public demo requests", () => {
  it("rejects invalid contact details without accessing the database", async () => {
    configureEnvironment();
    const app = await buildApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/v1/demo-requests",
        payload: { contactName: "A", hotelName: "Test Hotel", email: "invalid", contactConsent: false },
      });
      expect(response.statusCode, response.body).toBe(400);
      expect(response.json().error.code).toBe("VALIDATION_ERROR");
    } finally {
      await app.close();
    }
  });

  it("accepts a honeypot request without persisting and allows the landing origin", async () => {
    configureEnvironment();
    const app = await buildApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/v1/demo-requests",
        headers: { origin: "https://www.example.test" },
        payload: {
          contactName: "Test User",
          hotelName: "Test Hotel",
          email: "TEST@example.com",
          contactConsent: true,
          website: "https://spam.example.test",
        },
      });
      expect(response.statusCode, response.body).toBe(202);
      expect(response.json().data).toEqual({ accepted: true });
      expect(response.headers["access-control-allow-origin"]).toBe("https://www.example.test");
      expect(response.headers["access-control-allow-credentials"]).toBeUndefined();
      const protectedResponse = await app.inject({ method: "GET", url: "/v1/bookings", headers: { origin: "https://www.example.test" } });
      expect(protectedResponse.headers["access-control-allow-origin"]).toBe("https://app.example.test");
    } finally {
      await app.close();
    }
  });
});
