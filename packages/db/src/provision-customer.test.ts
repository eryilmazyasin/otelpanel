import { describe, expect, it } from "vitest";

import { readProvisionCustomerInput } from "./provision-customer.js";

const validEnvironment = {
  OTELPANEL_PROVISION_TENANT_NAME: "Martı Otel",
  OTELPANEL_PROVISION_PROPERTY_NAME: "Martı Otel Bodrum",
  OTELPANEL_PROVISION_OWNER_NAME: "Otel Sahibi",
  OTELPANEL_PROVISION_OWNER_USERNAME: "owner@example.com",
  OTELPANEL_PROVISION_OWNER_PASSWORD: "StrongOwner123",
};

describe("customer provisioning input", () => {
  it("uses safe operational defaults and normalizes the owner identity", () => {
    expect(readProvisionCustomerInput({ ...validEnvironment, OTELPANEL_PROVISION_OWNER_USERNAME: " Owner@Example.com " })).toMatchObject({
      ownerUsername: "owner@example.com",
      slug: "mart-otel",
      timezone: "Europe/Istanbul",
      currency: "TRY",
      businessDayCutoff: "04:00",
    });
  });

  it("rejects missing provisioning data before opening a database connection", () => {
    expect(() => readProvisionCustomerInput({})).toThrow(/tenantName is required/);
  });
});
