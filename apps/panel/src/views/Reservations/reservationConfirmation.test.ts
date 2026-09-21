import { describe, expect, it } from "vitest";

import { getReservationConfirmationViewModel } from "./reservationConfirmation.js";

const booking = {
  confirmationCode: "ABC123", status: "cancelled" as const, currency: "TRY",
  notes: "Yalnız personel görmeli", source: "internal-source",
  primaryGuest: { firstName: "Ada", lastName: "Yılmaz", phone: "555-secret", email: "secret@example.com", hasIdentityNumber: true },
  guests: [{ firstName: "Ada", lastName: "Yılmaz", occupancyType: "adult" as const, identityType: "passport" }, { firstName: "Ali", lastName: "Yılmaz", occupancyType: "child" as const }],
  rooms: [{ roomTypeName: "Deluxe", roomName: "101", checkIn: "2026-09-22", checkOut: "2026-09-25", nightlyRateMinor: "secret-rate", rateSource: "manual" }],
};

describe("reservation confirmation projection", () => {
  it("keeps only printable allowlisted data and calculates nights/finance", () => {
    const view = getReservationConfirmationViewModel({ propertyName: "Otel", timezone: "Europe/Istanbul", generatedAt: "2026-09-21T10:00:00.000Z", booking, statement: {
      totalChargesMinor: "10000", totalAdjustmentsMinor: "1000", totalPaymentsMinor: "7000", totalRefundsMinor: "500", balanceMinor: "2500",
    } });
    expect(view.title).toBe("İptal edilmiş rezervasyon");
    expect(view.rooms[0]?.nights).toBe(3);
    expect(view.finance).toMatchObject({ total: "9000", netCollected: "6500", balance: "2500", balanceLabel: "Kalan" });
    expect(JSON.stringify(view)).not.toContain("identity");
    expect(JSON.stringify(view)).not.toContain("phone");
    expect(JSON.stringify(view)).not.toContain("email");
    expect(JSON.stringify(view)).not.toContain("Yalnız personel görmeli");
    expect(JSON.stringify(view)).not.toContain("secret-rate");
    expect(JSON.stringify(view)).not.toContain("rateSource");
  });

  it("shows overpayments as a positive guest credit", () => {
    const view = getReservationConfirmationViewModel({ propertyName: "Otel", timezone: "Europe/Istanbul", generatedAt: "2026-09-21T10:00:00.000Z", booking, statement: {
      totalChargesMinor: "10000", totalAdjustmentsMinor: "0", totalPaymentsMinor: "12000", totalRefundsMinor: "0", balanceMinor: "-2000",
    } });

    expect(view.finance).toMatchObject({ balance: "2000", balanceLabel: "Fazla ödeme" });
  });
});
