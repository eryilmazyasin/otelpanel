import { describe, expect, it } from "vitest";

import { createPropertyMemberSchema, propertyMemberSchema, resetPropertyMemberPasswordSchema, updatePropertyMemberSchema, updatePropertyOperationsSchema, updatePropertyTgaSettingsSchema } from "./properties.js";

describe("updatePropertyTgaSettingsSchema", () => {
  it("preserves leading-zero codes and requires official values when enabled", () => {
    expect(updatePropertyTgaSettingsSchema.parse({ facilityId: "550e8400-e29b-41d4-a716-446655440000", provinceCode: "07", districtCode: "0123", officialRoomCount: 10, officialBedCount: 20, isEnabled: true })).toMatchObject({ provinceCode: "07", districtCode: "0123" });
    expect(updatePropertyTgaSettingsSchema.safeParse({ isEnabled: true, provinceCode: "07" }).success).toBe(false);
  });

  it("allows an empty disabled state", () => {
    expect(updatePropertyTgaSettingsSchema.parse({ isEnabled: false })).toEqual({ isEnabled: false });
    expect(updatePropertyTgaSettingsSchema.parse({ provinceCode: null, districtCode: null, officialRoomCount: null, officialBedCount: null, isEnabled: false })).toEqual({ provinceCode: null, districtCode: null, officialRoomCount: null, officialBedCount: null, isEnabled: false });
  });
});

describe("updatePropertyOperationsSchema", () => {
  it("accepts a valid hour and minute", () => {
    expect(updatePropertyOperationsSchema.parse({ businessDayCutoff: "04:30" })).toEqual({ businessDayCutoff: "04:30" });
  });

  it("rejects invalid or second-level values", () => {
    expect(updatePropertyOperationsSchema.safeParse({ businessDayCutoff: "24:00" }).success).toBe(false);
    expect(updatePropertyOperationsSchema.safeParse({ businessDayCutoff: "04:30:00" }).success).toBe(false);
  });
});

describe("propertyMemberSchema", () => {
  it("accepts a property member with a supported role", () => {
    expect(propertyMemberSchema.safeParse({
      userId: "e8c56e02-6bed-4a53-ad6c-7f754137b840",
      name: "Ayşe Yılmaz",
      username: "ayse.yilmaz",
      role: "reception",
      isActive: true,
    }).success).toBe(true);
  });

  it("rejects unsupported roles", () => {
    expect(propertyMemberSchema.safeParse({
      userId: "e8c56e02-6bed-4a53-ad6c-7f754137b840",
      name: "Ayşe Yılmaz",
      username: "ayse.yilmaz",
      role: "admin",
      isActive: true,
    }).success).toBe(false);
  });
});

describe("createPropertyMemberSchema", () => {
  it("normalizes a valid staff account", () => {
    expect(createPropertyMemberSchema.parse({
      name: "  Ayşe Yılmaz  ",
      username: "AYSE.YILMAZ",
      role: "reception",
      password: "Guvenli123",
    })).toEqual({ name: "Ayşe Yılmaz", username: "ayse.yilmaz", role: "reception", password: "Guvenli123" });
  });

  it("rejects owner assignment and short passwords", () => {
    expect(createPropertyMemberSchema.safeParse({ name: "Ayşe Yılmaz", username: "ayse.yilmaz", role: "owner", password: "Guvenli123" }).success).toBe(false);
    expect(createPropertyMemberSchema.safeParse({ name: "Ayşe Yılmaz", username: "ayse.yilmaz", role: "reception", password: "kisa" }).success).toBe(false);
  });
});

describe("updatePropertyMemberSchema", () => {
  it("accepts a supported role or access status", () => {
    expect(updatePropertyMemberSchema.safeParse({ role: "manager" }).success).toBe(true);
    expect(updatePropertyMemberSchema.safeParse({ isActive: false }).success).toBe(true);
  });

  it("rejects empty updates and owner assignment", () => {
    expect(updatePropertyMemberSchema.safeParse({}).success).toBe(false);
    expect(updatePropertyMemberSchema.safeParse({ role: "owner" }).success).toBe(false);
  });
});

describe("resetPropertyMemberPasswordSchema", () => {
  it("accepts matching passwords", () => {
    expect(resetPropertyMemberPasswordSchema.safeParse({ newPassword: "YeniParola123", newPasswordConfirmation: "YeniParola123" }).success).toBe(true);
  });

  it("rejects short or mismatched passwords", () => {
    expect(resetPropertyMemberPasswordSchema.safeParse({ newPassword: "kisa", newPasswordConfirmation: "kisa" }).success).toBe(false);
    expect(resetPropertyMemberPasswordSchema.safeParse({ newPassword: "YeniParola123", newPasswordConfirmation: "FarkliParola123" }).success).toBe(false);
  });
});
