import { describe, expect, it } from "vitest";

import { createPropertyMemberSchema, propertyMemberSchema, updatePropertyMemberSchema, updatePropertyOperationsSchema } from "./properties.js";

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
      email: "ayse@example.com",
      role: "reception",
      isActive: true,
    }).success).toBe(true);
  });

  it("rejects unsupported roles", () => {
    expect(propertyMemberSchema.safeParse({
      userId: "e8c56e02-6bed-4a53-ad6c-7f754137b840",
      name: "Ayşe Yılmaz",
      email: "ayse@example.com",
      role: "admin",
      isActive: true,
    }).success).toBe(false);
  });
});

describe("createPropertyMemberSchema", () => {
  it("normalizes a valid staff account", () => {
    expect(createPropertyMemberSchema.parse({
      name: "  Ayşe Yılmaz  ",
      email: "AYSE@EXAMPLE.COM",
      role: "reception",
      password: "Guvenli123",
    })).toEqual({ name: "Ayşe Yılmaz", email: "ayse@example.com", role: "reception", password: "Guvenli123" });
  });

  it("rejects owner assignment and short passwords", () => {
    expect(createPropertyMemberSchema.safeParse({ name: "Ayşe Yılmaz", email: "ayse@example.com", role: "owner", password: "Guvenli123" }).success).toBe(false);
    expect(createPropertyMemberSchema.safeParse({ name: "Ayşe Yılmaz", email: "ayse@example.com", role: "reception", password: "kisa" }).success).toBe(false);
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
