import { describe, expect, it } from "vitest";

import { getDailyCashTotals, normalizeCashierPaymentMethod } from "./daily-cash-summary.js";

describe("daily cash summary", () => {
  it("totals payments and refunds by method", () => {
    const summary = getDailyCashTotals([
      { type: "payment", amountMinor: 10_000n, paymentMethod: "cash" },
      { type: "payment", amountMinor: 5_000n, paymentMethod: "credit_card" },
      { type: "refund", amountMinor: 2_000n, paymentMethod: "cash" },
    ]);

    expect(summary.totalPaymentsMinor).toBe(15_000n);
    expect(summary.totalRefundsMinor).toBe(2_000n);
    expect(summary.netCollectedMinor).toBe(13_000n);
    expect(summary.methods.find((item) => item.method === "cash")).toEqual({ method: "cash", paymentsMinor: 10_000n, refundsMinor: 2_000n, netMinor: 8_000n });
  });

  it("keeps legacy movements without a recognized method under other", () => {
    const summary = getDailyCashTotals([{ type: "payment", amountMinor: 750n, paymentMethod: null }]);
    expect(summary.methods.find((item) => item.method === "other")?.netMinor).toBe(750n);
    expect(normalizeCashierPaymentMethod("legacy_method")).toBe("other");
  });
});
