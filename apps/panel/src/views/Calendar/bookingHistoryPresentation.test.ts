import { describe, expect, it } from "vitest";

import type { BookingHistoryEntry } from "@otelpanel/contracts";

import { formatBookingHistoryDateTime, getBookingHistoryPresentation } from "./bookingHistoryPresentation.js";

const entry: BookingHistoryEntry = {
  id: "00000000-0000-4000-8000-000000000001",
  action: "booking.created",
  actorName: "Demo Yönetici",
  metadata: {},
  createdAt: "2026-09-08T12:30:00.000Z",
};

describe("booking history presentation", () => {
  it("formats operation time in the property timezone", () => {
    expect(formatBookingHistoryDateTime(entry.createdAt, "Europe/Istanbul")).toBe("8 Eyl 2026 15:30");
  });

  it("describes room moves with a user-facing reason", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "booking.room_moved",
      metadata: {
        previousRoomName: "101",
        roomName: "204",
        reason: "room_issue",
        note: "Klima arızası",
      },
    }, "TRY")).toEqual({
      title: "Oda değiştirildi",
      description: "Oda 101 → Oda 204 · Oda sorunu · Klima arızası",
    });
  });

  it("shows room type transition for a complimentary upgrade", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "booking.room_moved",
      metadata: {
        previousRoomName: "101",
        previousRoomTypeName: "Standart",
        roomName: "204",
        roomTypeName: "Deluxe",
        reason: "complimentary_upgrade",
      },
    }, "TRY")).toEqual({
      title: "Oda değiştirildi",
      description: "Oda 101 (Standart) → Oda 204 (Deluxe) · Ücretsiz upgrade",
    });
  });

  it("summarizes extension rooms and the added folio charge", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "booking.stay_extended",
      metadata: {
        addedChargeMinor: "250000",
        rooms: [{ roomName: "102", addedNightCount: 2, checkOut: "2026-09-12" }],
      },
    }, "TRY")).toEqual({
      title: "Konaklama uzatıldı",
      description: "Oda 102 · 2 ek gece · Yeni çıkış 12 Eyl 2026 / Ek ücret ₺2.500,00",
    });
  });

  it("explains the financial decision made while shortening a stay", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "booking.stay_shortened",
      metadata: {
        folioAdjustment: "keep_charges",
        rooms: [{ roomName: "105", removedNightCount: 1, checkOut: "2026-09-10" }],
      },
    }, "TRY")).toEqual({
      title: "Konaklama kısaltıldı",
      description: "Oda 105 · 1 gece kısaltıldı · Yeni çıkış 10 Eyl 2026 / Mevcut ücret korundu",
    });
  });

  it("shows the recorded cancellation reason", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "booking.cancelled",
      metadata: { cancellationReason: "guest_request" },
    }, "TRY")).toEqual({
      title: "Rezervasyon iptal edildi",
      description: "Neden: Misafir talebi",
    });
  });

  it("describes a payment without repeating its default description", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "folio.payment_added",
      metadata: { amountMinor: "200000", paymentMethod: "credit_card", description: "Tahsilat" },
    }, "TRY")).toEqual({
      title: "Tahsilat alındı",
      description: "₺2.000,00 · Kredi / banka kartı",
    });
  });

  it("describes a refund with its method and explanation", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "folio.refund_added",
      metadata: { amountMinor: "50000", paymentMethod: "cash", description: "Fazla tahsilat" },
    }, "TRY")).toEqual({
      title: "Ödeme iadesi yapıldı",
      description: "₺500,00 · Nakit · Fazla tahsilat",
    });
  });

  it("describes an extra charge and its later cancellation as separate user actions", () => {
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "folio.extra_added",
      metadata: { amountMinor: "20000", category: "minibar", description: "Su" },
    }, "TRY")).toEqual({
      title: "Ekstra ücret eklendi",
      description: "₺200,00 · Minibar · Su",
    });
    expect(getBookingHistoryPresentation({
      ...entry,
      action: "folio.entry_reversed",
      metadata: { amountMinor: "20000", reversedDescription: "Su", reason: "Yanlış girildi" },
    }, "TRY")).toEqual({
      title: "Ekstra ücret iptal edildi",
      description: "İptal edilen: Su · ₺200,00 · Neden: Yanlış girildi",
    });
  });
});
