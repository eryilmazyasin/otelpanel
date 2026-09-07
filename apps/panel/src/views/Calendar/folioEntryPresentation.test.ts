import { describe, expect, it } from "vitest";

import type { FolioEntry } from "../../types.js";
import { formatFolioEntryDateTime, getFolioEntryAuditLabel, getFolioEntryKindLabel, getReversedEntryDescription } from "./folioEntryPresentation.js";

const entry: FolioEntry = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "extra",
  amountMinor: "1000",
  description: "Su",
  category: "minibar",
  paymentMethod: null,
  reversesEntryId: null,
  isReversed: false,
  createdByName: "Demo Yönetici",
  createdAt: "2026-09-08T12:30:00.000Z",
};

describe("folio entry presentation", () => {
  it("formats audit time in the property timezone", () => {
    expect(formatFolioEntryDateTime(entry.createdAt, "Europe/Istanbul")).toBe("8 Eyl 2026 15:30");
  });

  it("describes payment methods and extra categories with their movement type", () => {
    expect(getFolioEntryKindLabel(entry)).toBe("Ekstra ücret · Minibar");
    expect(getFolioEntryKindLabel({ ...entry, type: "payment", category: null, paymentMethod: "credit_card" })).toBe("Tahsilat · Kredi / banka kartı");
  });

  it("resolves the original movement of a cancellation entry", () => {
    const reversal = { ...entry, id: "00000000-0000-4000-8000-000000000002", type: "reversal" as const, reversesEntryId: entry.id };
    expect(getReversedEntryDescription(reversal, [entry, reversal])).toBe("Su");
    expect(getFolioEntryAuditLabel(reversal, [entry, reversal], "Europe/Istanbul")).toBe("Ücret iptali · 8 Eyl 2026 15:30 · Demo Yönetici · İptal edilen: Su");
  });
});
