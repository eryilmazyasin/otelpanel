import { describe, expect, it } from "vitest";

import { readCreateCustomerInput } from "./create-customer.js";
import { redactOwnerProvisioningErrorMessage } from "./owner-provisioning.js";

const validEnvironment = {
  OTELPANEL_CUSTOMER_NAME: "Martı Otel",
  OTELPANEL_PROPERTY_NAME: "Martı Otel Bodrum",
  OTELPANEL_OWNER_NAME: "Otel Sahibi",
  OTELPANEL_OWNER_USERNAME: "owner@example.com",
  OTELPANEL_OWNER_PASSWORD: "StrongOwner123",
};

describe("customer creation input", () => {
  it("uses safe operational defaults and normalizes the owner identity", () => {
    expect(readCreateCustomerInput({ ...validEnvironment, OTELPANEL_OWNER_USERNAME: " Owner@Example.com " })).toMatchObject({
      ownerUsername: "owner@example.com",
      slug: "mart-otel",
      timezone: "Europe/Istanbul",
      currency: "TRY",
      businessDayCutoff: "04:00",
    });
  });

  it("accepts a simple temporary password but rejects missing data and short passwords", () => {
    expect(() => readCreateCustomerInput({})).toThrow(/tenantName is required/);
    expect(readCreateCustomerInput({ ...validEnvironment, OTELPANEL_OWNER_PASSWORD: "123456789" }).ownerPassword).toBe("123456789");
    expect(() => readCreateCustomerInput({ ...validEnvironment, OTELPANEL_OWNER_PASSWORD: "1234567" })).toThrow(/8-128/);
  });

  it("redacts a supplied password from errors", () => {
    expect(redactOwnerProvisioningErrorMessage(new Error(`Failed for ${validEnvironment.OTELPANEL_OWNER_PASSWORD}`), validEnvironment.OTELPANEL_OWNER_PASSWORD)).toBe("Failed for [redacted]");
  });
});
