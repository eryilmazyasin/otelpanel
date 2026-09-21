import { describe, expect, it } from "vitest";

import { getReservationShareLinks } from "./reservationShare.js";

const input = {
  propertyName: "Deniz Otel",
  primaryGuestName: "Ayşe Yılmaz",
  confirmationCode: "RSV-42",
  status: "confirmed" as const,
  primaryGuestEmail: "ayse@example.com",
  rooms: [{ roomTypeName: "Deluxe", roomName: "101", checkIn: "2026-09-22", checkOut: "2026-09-25" }],
};

describe("reservation share links", () => {
  it("encodes an allowlisted reservation message for WhatsApp", () => {
    const links = getReservationShareLinks(input);

    expect(links.message).toContain("Deniz Otel");
    expect(links.message).toContain("Rezervasyon kodu: RSV-42");
    expect(links.message).not.toContain("ayse@example.com");
    expect(links.message).not.toContain("not");
    expect(links.whatsappUrl).toBe(`https://wa.me/?text=${encodeURIComponent(links.message)}`);
  });

  it("uses the primary guest email as the mailto recipient when available", () => {
    const links = getReservationShareLinks(input);

    expect(links.emailUrl).toContain("mailto:ayse%40example.com?");
    expect(links.emailUrl).toContain(`body=${encodeURIComponent(links.message)}`);
  });

  it("leaves the mailto recipient empty when no email is available", () => {
    const links = getReservationShareLinks({ ...input, primaryGuestEmail: null });

    expect(links.emailUrl.startsWith("mailto:?")).toBe(true);
  });
});
