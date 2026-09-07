import { describe, expect, it } from "vitest";

import type { FolioStatement } from "@otelpanel/contracts";

import { formatStatementDateTime, getStatementBalanceLabel, getStatementEntryLabel, getStatementEntrySign } from "./folioStatementPresentation.js";

const entry: FolioStatement["entries"][number] = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "payment",
  amountMinor: "5000",
  description: "Tahsilat",
  category: null,
  paymentMethod: "credit_card",
  reversesEntryId: null,
  isReversed: false,
  createdByName: "Demo Yönetici",
  createdAt: "2026-09-08T12:30:00.000Z",
};

describe("folio statement presentation", () => {
  it("presents transaction labels and financial signs", () => {
    expect(getStatementEntryLabel(entry)).toBe("Tahsilat · Kredi / banka kartı");
    expect(getStatementEntrySign(entry)).toBe("−");
    expect(getStatementEntryLabel({ ...entry, type: "extra", category: "minibar", paymentMethod: null })).toBe("Ekstra · Minibar");
  });

  it("formats timestamps in the property timezone", () => {
    expect(formatStatementDateTime(entry.createdAt, "Europe/Istanbul")).toBe("8 Eyl 2026 15:30");
  });

  it("describes positive, negative, and settled balances", () => {
    expect(getStatementBalanceLabel("100")).toBe("Kalan bakiye");
    expect(getStatementBalanceLabel("-100")).toBe("Fazla ödeme");
    expect(getStatementBalanceLabel("0")).toBe("Bakiye");
  });
});
