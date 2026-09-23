import { describe, expect, it } from "vitest";

import { getActiveRoomCharges, getFolioDispositionSummary } from "./folio-disposition.js";

const entry = (id: string, type: "room_charge" | "extra" | "payment" | "reversal", amountMinor: bigint, reversesEntryId: string | null = null) => ({ id, type, amountMinor, reversesEntryId, description: id });

describe("folio disposition", () => {
  it("selects only active room charges and ignores extras and payments", () => {
    const roomCharge = entry("room-1", "room_charge", 20_000n);
    const reversedRoomCharge = entry("room-2", "room_charge", 10_000n);
    const entries = [roomCharge, reversedRoomCharge, entry("reversal-1", "reversal", 10_000n, "room-2"), entry("extra-1", "extra", 2_000n), entry("payment-1", "payment", 5_000n)];

    expect(getActiveRoomCharges(entries)).toEqual([roomCharge]);
  });

  it("calculates reversal totals and resulting balance", () => {
    const entries = [entry("room-1", "room_charge", 20_000n), entry("extra-1", "extra", 2_000n), entry("payment-1", "payment", 5_000n)];

    expect(getFolioDispositionSummary(entries, "reverse_room_charges")).toMatchObject({
      reversedCount: 1,
      reversedAmountMinor: 20_000n,
      resultingBalanceMinor: -3_000n,
    });
    expect(getFolioDispositionSummary(entries, "keep_room_charges")).toMatchObject({
      reversedCount: 0,
      reversedAmountMinor: 0n,
      resultingBalanceMinor: 17_000n,
    });
  });
});
