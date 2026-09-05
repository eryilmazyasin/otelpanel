import { describe, expect, it } from "vitest";

import { normalizeCustomerEmail, normalizeCustomerName, normalizeCustomerPhone, normalizeCustomerSearch } from "./customer-profile.js";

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
});
