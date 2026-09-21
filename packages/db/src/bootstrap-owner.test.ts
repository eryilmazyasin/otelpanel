import { describe, expect, it } from "vitest";

import { readBootstrapOwnerInput, redactBootstrapErrorMessage, validateBootstrapOwnerInput } from "./bootstrap-owner.js";

const valid = {
  tenantName: "Yelken Otel",
  propertyName: "Yelken Otel Alaçatı",
  ownerName: "Otel Sahibi",
  ownerUsername: "owner@example.com",
  ownerPassword: "StrongOwner123",
  timezone: "Europe/Istanbul",
  currency: "TRY",
  businessDayCutoff: "04:00",
};

describe("owner bootstrap input", () => {
  it("normalizes username and derives a tenant slug", () => {
    expect(validateBootstrapOwnerInput({ ...valid, ownerUsername: " Owner@Example.com " })).toMatchObject({ ownerUsername: "owner@example.com", slug: "yelken-otel" });
  });

  it("rejects missing and weak credentials", () => {
    expect(() => readBootstrapOwnerInput({})).toThrow(/tenantName is required/);
    expect(() => validateBootstrapOwnerInput({ ...valid, ownerPassword: "weakpassword" })).toThrow(/12-128/);
  });

  it("never prints a supplied password and preserves useful errors when it is missing", () => {
    expect(redactBootstrapErrorMessage(new Error(`Failed for ${valid.ownerPassword}`), valid.ownerPassword)).toBe("Failed for [redacted]");
    expect(redactBootstrapErrorMessage(new Error("ownerPassword is required"), "")).toBe("ownerPassword is required");
  });
});
