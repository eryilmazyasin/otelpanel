import { describe, expect, it } from "vitest";

import { changePasswordSchema, loginSchema } from "./auth.js";

describe("loginSchema", () => {
  it("normalizes a username", () => {
    expect(loginSchema.parse({ username: "  DEMO.USER  ", password: "Demo1234!" })).toEqual({ username: "demo.user", password: "Demo1234!" });
  });
});

describe("changePasswordSchema", () => {
  it("accepts matching new passwords", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "Mevcut123", newPassword: "YeniParola123", newPasswordConfirmation: "YeniParola123" }).success).toBe(true);
  });

  it("rejects mismatched or unchanged passwords", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "Mevcut123", newPassword: "YeniParola123", newPasswordConfirmation: "FarkliParola123" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "AyniParola123", newPassword: "AyniParola123", newPasswordConfirmation: "AyniParola123" }).success).toBe(false);
  });
});

describe("sessionContextSchema", () => {
  it("requires the temporary-password status", async () => {
    const { sessionContextSchema } = await import("./auth.js");
    const session = {
      user: { id: "00000000-0000-4000-8000-000000000000", name: "Kullanıcı", username: "kullanici" },
      tenant: { id: "00000000-0000-4000-8000-000000000001", name: "Tenant" },
      property: { id: "00000000-0000-4000-8000-000000000002", name: "Tesis", timezone: "Europe/Istanbul", businessDayCutoff: "04:00:00", currency: "TRY" },
      role: "owner",
      accessToken: "token",
    };

    expect(sessionContextSchema.safeParse(session).success).toBe(false);
    expect(sessionContextSchema.parse({ ...session, mustChangePassword: true }).mustChangePassword).toBe(true);
  });
});
