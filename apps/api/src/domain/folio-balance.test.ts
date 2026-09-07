import { describe, expect, it } from "vitest";

import { getFolioBalance, getFolioStatementTotals, getRefundableFolioAmount, getSignedFolioAmount, shouldCloseDepartedFolio } from "./folio-balance.js";

describe("folio balance", () => {
  it("subtracts settlement entries and adds charge entries", () => {
    expect(getSignedFolioAmount("payment", 2_000n)).toBe(-2_000n);
    expect(getSignedFolioAmount("discount", 500n)).toBe(-500n);
    expect(getSignedFolioAmount("reversal", 750n)).toBe(-750n);
    expect(getSignedFolioAmount("room_charge", 3_000n)).toBe(3_000n);
    expect(getSignedFolioAmount("extra", 250n)).toBe(250n);
    expect(getSignedFolioAmount("refund", 1_000n)).toBe(1_000n);
  });

  it("limits refunds to collected payments remaining after earlier refunds", () => {
    expect(getRefundableFolioAmount([
      { type: "payment", amountMinor: 5_000n },
      { type: "payment", amountMinor: 2_000n },
      { type: "refund", amountMinor: 1_500n },
      { type: "extra", amountMinor: 8_000n },
    ])).toBe(5_500n);
    expect(getRefundableFolioAmount([{ type: "refund", amountMinor: 1_000n }])).toBe(0n);
  });

  it("closes a departed folio only when its financial balance is zero", () => {
    const charges = [{ type: "room_charge" as const, amountMinor: 5_000n }];
    expect(getFolioBalance(charges)).toBe(5_000n);
    expect(shouldCloseDepartedFolio(charges)).toBe(false);
    expect(shouldCloseDepartedFolio([...charges, { type: "payment", amountMinor: 5_000n }])).toBe(true);
    expect(shouldCloseDepartedFolio([...charges, { type: "payment", amountMinor: 6_000n }])).toBe(false);
  });

  it("separates statement totals while preserving the signed balance", () => {
    expect(getFolioStatementTotals([
      { type: "room_charge", amountMinor: 10_000n },
      { type: "extra", amountMinor: 2_000n },
      { type: "reversal", amountMinor: 500n },
      { type: "discount", amountMinor: 1_000n },
      { type: "payment", amountMinor: 8_000n },
      { type: "refund", amountMinor: 1_000n },
    ])).toEqual({
      totalChargesMinor: 12_000n,
      totalAdjustmentsMinor: 1_500n,
      totalPaymentsMinor: 8_000n,
      totalRefundsMinor: 1_000n,
      balanceMinor: 3_500n,
    });
  });
});
