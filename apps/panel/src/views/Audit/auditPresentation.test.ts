import { describe, expect, it } from "vitest";

import { getAuditActionLabel, getAuditEntityLabel } from "./auditPresentation.js";

describe("audit presentation", () => {
  it("uses user-facing labels for known actions and entities", () => {
    expect(getAuditActionLabel("booking.checked_in")).toBe("Check-in yapıldı");
    expect(getAuditActionLabel("property_member.password_reset")).toBe("Personel parolası değiştirildi");
    expect(getAuditEntityLabel("booking_guest")).toBe("Konaklayan");
  });

  it("does not expose unknown technical codes", () => {
    expect(getAuditActionLabel("future.technical_action")).toBe("Sistem işlemi");
    expect(getAuditEntityLabel("future_entity")).toBe("Kayıt");
  });
});
