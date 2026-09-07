import { describe, expect, it } from "vitest";

import { cancelBookingActionSchema } from "./bookings.js";

describe("cancelBookingActionSchema", () => {
  it("requires a cancellation reason", () => {
    expect(cancelBookingActionSchema.safeParse({ version: 1 }).success).toBe(false);
  });

  it("accepts a known reason and trims the optional note", () => {
    expect(cancelBookingActionSchema.parse({
      version: 2,
      cancellationReason: "guest_request",
      cancellationNote: "  Misafir telefonla iptal etti.  ",
    })).toEqual({
      version: 2,
      cancellationReason: "guest_request",
      cancellationNote: "Misafir telefonla iptal etti.",
    });
  });

  it("rejects cancellation notes longer than 500 characters", () => {
    expect(cancelBookingActionSchema.safeParse({
      version: 1,
      cancellationReason: "other",
      cancellationNote: "a".repeat(501),
    }).success).toBe(false);
  });
});
