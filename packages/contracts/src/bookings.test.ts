import { describe, expect, it } from "vitest";

import { cancelBookingActionSchema, extendBookingStaySchema } from "./bookings.js";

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

describe("extendBookingStaySchema", () => {
  const bookingRoomId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";

  it("accepts one or more room extensions", () => {
    expect(extendBookingStaySchema.parse({
      version: 3,
      rooms: [{ bookingRoomId, checkOut: "2026-09-12" }],
    })).toEqual({
      version: 3,
      rooms: [{ bookingRoomId, checkOut: "2026-09-12" }],
    });
  });

  it("requires a room and rejects duplicate assignments", () => {
    expect(extendBookingStaySchema.safeParse({ version: 3, rooms: [] }).success).toBe(false);
    expect(extendBookingStaySchema.safeParse({
      version: 3,
      rooms: [
        { bookingRoomId, checkOut: "2026-09-12" },
        { bookingRoomId, checkOut: "2026-09-13" },
      ],
    }).success).toBe(false);
  });
});
