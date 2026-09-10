import { describe, expect, it } from "vitest";

import { getDefaultFolioPaymentAmount } from "./folioPaymentAmount.js";

describe("getDefaultFolioPaymentAmount", () => {
  it("uses a positive folio balance as the default payment amount", () => {
    expect(getDefaultFolioPaymentAmount("400000")).toBe(4000);
  });

  it("does not suggest a payment for settled or credit folios", () => {
    expect(getDefaultFolioPaymentAmount("0")).toBe("");
    expect(getDefaultFolioPaymentAmount("-150000")).toBe("");
  });
});
