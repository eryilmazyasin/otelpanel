import { describe, expect, it } from "vitest";

import { getFolioEntryReversalState, getReversedFolioEntryIds } from "./folio-reversal.js";

const extra = { id: "extra-1", type: "extra" as const, reversesEntryId: null };

describe("folio entry reversal", () => {
  it("allows an unreversed manual extra", () => {
    expect(getFolioEntryReversalState(extra, [extra])).toBe("eligible");
  });

  it("rejects unsupported or already reversed entries", () => {
    const payment = { id: "payment-1", type: "payment" as const, reversesEntryId: null };
    const reversal = { id: "reversal-1", type: "reversal" as const, reversesEntryId: extra.id };

    expect(getFolioEntryReversalState(payment, [payment])).toBe("unsupported");
    expect(getFolioEntryReversalState(extra, [extra, reversal])).toBe("already_reversed");
    expect(getReversedFolioEntryIds([extra, reversal])).toEqual(new Set([extra.id]));
  });
});
