import { describe, expect, it } from "vitest";

import { getSignedFolioAmount } from "./folio-balance.js";

describe("folio balance", () => {
  it("subtracts settlement entries and adds charge entries", () => {
    expect(getSignedFolioAmount("payment", 2_000n)).toBe(-2_000n);
    expect(getSignedFolioAmount("discount", 500n)).toBe(-500n);
    expect(getSignedFolioAmount("reversal", 750n)).toBe(-750n);
    expect(getSignedFolioAmount("room_charge", 3_000n)).toBe(3_000n);
    expect(getSignedFolioAmount("extra", 250n)).toBe(250n);
    expect(getSignedFolioAmount("refund", 1_000n)).toBe(1_000n);
  });
});
