import { describe, expect, it } from "vitest";

import { getCustomerEmailLockKey, normalizeCustomerEmail, normalizeCustomerName, normalizeCustomerPhone, normalizeCustomerSearch } from "./customer-profile.js";

describe("customer profile normalization", () => {
  it("normalizes Turkish phone formats to the same searchable value", () => {
    expect(normalizeCustomerPhone("0539 672 60 83")).toBe("905396726083");
    expect(normalizeCustomerPhone("+90 539 672 60 83")).toBe("905396726083");
  });

  it("normalizes email and names without changing the display values", () => {
    expect(normalizeCustomerEmail("  YASIN@Example.COM ")).toBe("yasin@example.com");
    expect(normalizeCustomerName(" İpek ", " IŞIK ")).toBe("ipek isik");
    expect(normalizeCustomerSearch("Çağrı ŞEN")).toBe("cagri sen");
  });

  it("scopes the email concurrency lock to the tenant", () => {
    expect(getCustomerEmailLockKey("tenant-a", "guest@example.com")).toBe("tenant-a:email:guest@example.com");
    expect(getCustomerEmailLockKey("tenant-b", "guest@example.com")).not.toBe(getCustomerEmailLockKey("tenant-a", "guest@example.com"));
  });
});
