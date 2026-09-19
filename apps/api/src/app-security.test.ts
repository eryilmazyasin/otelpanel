import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApp } from "./app.js";

const configureEnvironment = (nodeEnv: "development" | "production") => {
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("DATABASE_URL", "postgres://otelpanel:otelpanel@127.0.0.1:1/otelpanel_test");
  vi.stubEnv("DATABASE_ADMIN_URL", "postgres://otelpanel:otelpanel@127.0.0.1:1/otelpanel_test");
  vi.stubEnv("JWT_ACCESS_SECRET", "test-access-secret-with-at-least-32-characters");
  vi.stubEnv("JWT_REFRESH_SECRET", "test-refresh-secret-with-at-least-32-characters");
  vi.stubEnv("PII_ENCRYPTION_KEY", "test-pii-encryption-key-with-32-characters");
  vi.stubEnv("INTEGRATION_CREDENTIAL_ENCRYPTION_KEY", "test-integration-key-with-32-characters");
  vi.stubEnv("PANEL_ORIGIN", "https://panel.example.test");
};

afterEach(() => vi.unstubAllEnvs());

describe("API security baseline", () => {
  it("adds production security headers and does not expose API docs", async () => {
    configureEnvironment("production");
    const app = await buildApp();

    try {
      const response = await app.inject({ method: "GET", url: "/health/live" });
      expect(response.statusCode).toBe(200);
      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["x-frame-options"]).toBe("DENY");
      expect(response.headers["referrer-policy"]).toBe("no-referrer");
      expect(response.headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
      expect(response.headers["strict-transport-security"]).toBe("max-age=31536000");
      expect(response.headers["content-security-policy"]).toContain("default-src 'none'");
      expect((await app.inject({ method: "GET", url: "/docs" })).statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  it("rejects request bodies larger than one megabyte", async () => {
    configureEnvironment("development");
    const app = await buildApp();

    try {
      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/login",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({ username: "user", password: "x".repeat(1_048_576) }),
      });
      expect(response.statusCode).toBe(413);
    } finally {
      await app.close();
    }
  });
});
