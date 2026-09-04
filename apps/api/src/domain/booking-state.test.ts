import { describe, expect, it } from "vitest";

import { assertBookingTransition, calculateNights } from "./booking-state.js";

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
});
