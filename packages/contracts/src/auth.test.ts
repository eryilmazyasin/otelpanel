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
