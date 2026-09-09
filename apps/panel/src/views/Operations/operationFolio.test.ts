import { describe, expect, it } from "vitest";

import type { BookingOperation } from "@otelpanel/contracts";

import { getOperationFolioSummary, requiresCheckoutBalanceConfirmation } from "./operationFolio.js";

const departure = (folioBalanceMinor: string | null): BookingOperation => ({
  bookingId: "00000000-0000-4000-8000-000000000001",
  version: 1,
  confirmationCode: "OP-FOLIO",
  status: "checked_in",
  kind: "departure_today",
  scheduledDate: "2026-09-07",
  primaryGuestName: "Test Misafir",
  primaryGuestPhone: "05550000000",
  roomNames: ["101"],
  currency: "TRY",
  folioBalanceMinor,
  missingIdentityGuestCount: 0,
  unreadyRoomNames: [],
  notes: null,
  isImportantNote: false,
});

describe("operation folio summary", () => {
  it("distinguishes settled, due, and credit balances", () => {
    expect(getOperationFolioSummary(departure("0"))).toEqual({ kind: "settled", label: "Ödeme tamamlandı" });
    expect(getOperationFolioSummary(departure("125000"))).toEqual({ kind: "due", label: "Tahsil edilecek ₺1.250,00" });
    expect(getOperationFolioSummary(departure("-5000"))).toEqual({ kind: "credit", label: "Fazla ödeme/iade ₺50,00" });
  });

  it("requires confirmation only for a known non-zero balance", () => {
    expect(requiresCheckoutBalanceConfirmation(departure("125000"))).toBe(true);
    expect(requiresCheckoutBalanceConfirmation(departure("-5000"))).toBe(true);
    expect(requiresCheckoutBalanceConfirmation(departure("0"))).toBe(false);
    expect(requiresCheckoutBalanceConfirmation(departure(null))).toBe(false);
  });
});
