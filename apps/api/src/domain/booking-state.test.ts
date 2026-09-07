import { describe, expect, it } from "vitest";

import { assertBookingActionDate, assertBookingTransition, assertGuestIdentitiesComplete, calculateNights, getBookingOperation } from "./booking-state.js";

describe("booking domain", () => {
  it("treats checkout as an exclusive date", () => {
    expect(calculateNights("2026-09-04", "2026-09-07")).toBe(3);
  });

  it("allows the normal lifecycle", () => {
    expect(() => assertBookingTransition("confirmed", "checked_in")).not.toThrow();
    expect(() => assertBookingTransition("checked_in", "checked_out")).not.toThrow();
  });

  it("blocks invalid lifecycle jumps", () => {
    expect(() => assertBookingTransition("confirmed", "checked_out")).toThrow();
  });

  it("blocks check-in before the planned arrival date but allows an active stay to check out early", () => {
    const rooms = [{ checkIn: "2026-09-10" }];

    expect(() => assertBookingActionDate("checked_in", rooms, "2026-09-05")).toThrow();
    expect(() => assertBookingActionDate("checked_out", rooms, "2026-09-05")).not.toThrow();
    expect(() => assertBookingActionDate("checked_in", rooms, "2026-09-10")).not.toThrow();
  });

  it("allows no-show only when every room has reached its planned arrival date", () => {
    const rooms = [{ checkIn: "2026-09-05" }, { checkIn: "2026-09-10" }];

    expect(() => assertBookingActionDate("no_show", rooms, "2026-09-05")).toThrow("2026-09-10");
    expect(() => assertBookingActionDate("no_show", rooms, "2026-09-10")).not.toThrow();
  });

  it("builds daily operation tasks from the latest room date", () => {
    const rooms = [
      { checkIn: "2026-09-05", checkOut: "2026-09-08" },
      { checkIn: "2026-09-06", checkOut: "2026-09-10" },
    ];

    expect(getBookingOperation("confirmed", rooms, "2026-09-05")).toBeNull();
    expect(getBookingOperation("confirmed", rooms, "2026-09-06")).toEqual({ kind: "arrival_today", scheduledDate: "2026-09-06" });
    expect(getBookingOperation("checked_in", rooms, "2026-09-11")).toEqual({ kind: "departure_overdue", scheduledDate: "2026-09-10" });
    expect(getBookingOperation("cancelled", rooms, "2026-09-11")).toBeNull();
  });

  it("requires identity information from every staying guest before check-in", () => {
    expect(() => assertGuestIdentitiesComplete([
      { firstName: "Ayşe", lastName: "Yılmaz", identityCiphertext: "encrypted" },
      { firstName: "Mehmet", lastName: "Yılmaz", identityCiphertext: null },
    ])).toThrow("Eksik: Mehmet Yılmaz");
    expect(() => assertGuestIdentitiesComplete([
      { firstName: "Ayşe", lastName: "Yılmaz", identityCiphertext: "encrypted" },
    ])).not.toThrow();
  });
});
