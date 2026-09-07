import { describe, expect, it } from "vitest";

import type { FolioEntry } from "../../types.js";
import { canReverseFolioEntry } from "./folioEntryActions.js";

const extra: FolioEntry = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "extra",
  amountMinor: "1000",
  description: "Minibar",
  category: "minibar",
  paymentMethod: null,
  reversesEntryId: null,
  isReversed: false,
  createdByName: "Demo Yönetici",
  createdAt: "2026-09-07T12:00:00.000Z",
};

describe("folio entry actions", () => {
  it("allows managers to reverse an open, unreversed manual extra", () => {
    expect(canReverseFolioEntry(extra, true, false)).toBe(true);
  });

  it("rejects closed, unauthorized, already reversed, or non-extra entries", () => {
    expect(canReverseFolioEntry(extra, false, false)).toBe(false);
    expect(canReverseFolioEntry(extra, true, true)).toBe(false);
    expect(canReverseFolioEntry({ ...extra, isReversed: true }, true, false)).toBe(false);
    expect(canReverseFolioEntry({ ...extra, type: "payment" }, true, false)).toBe(false);
  });
});
