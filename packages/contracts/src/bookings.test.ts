import { describe, expect, it } from "vitest";

import { cancelBookingActionSchema, dailyOperationsSummarySchema, extendBookingStaySchema, moveBookingRoomSchema, reservationListQuerySchema, shortenBookingStaySchema } from "./bookings.js";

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

  it("accepts an explicit extension rate for a legacy zero-rate room", () => {
    expect(extendBookingStaySchema.parse({
      version: 3,
      rooms: [{ bookingRoomId, checkOut: "2026-09-12", nightlyRateMinor: "400000" }],
    }).rooms[0]?.nightlyRateMinor).toBe(400000n);
  });
});

describe("moveBookingRoomSchema", () => {
  it("accepts an auditable room move", () => {
    expect(moveBookingRoomSchema.parse({
      version: 4,
      bookingRoomId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      targetRoomId: "e04dc97c-1c63-4ed3-bd72-296552833c56",
      reason: "guest_request",
      note: "  Daha sessiz oda istedi.  ",
    }).note).toBe("Daha sessiz oda istedi.");
  });

  it("rejects an unknown move reason", () => {
    expect(moveBookingRoomSchema.safeParse({
      version: 4,
      bookingRoomId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      targetRoomId: "e04dc97c-1c63-4ed3-bd72-296552833c56",
      reason: "upgrade",
    }).success).toBe(false);
  });
});

describe("shortenBookingStaySchema", () => {
  const bookingRoomId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";

  it("requires an explicit folio decision", () => {
    expect(shortenBookingStaySchema.safeParse({
      version: 5,
      rooms: [{ bookingRoomId, checkOut: "2026-09-10" }],
    }).success).toBe(false);
  });

  it("accepts shortening while retaining the existing charge", () => {
    expect(shortenBookingStaySchema.parse({
      version: 5,
      rooms: [{ bookingRoomId, checkOut: "2026-09-10" }],
      folioAdjustment: "keep_charges",
    }).folioAdjustment).toBe("keep_charges");
  });
});

describe("reservationListQuerySchema", () => {
  const propertyId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";

  it("applies safe pagination and filter defaults", () => {
    expect(reservationListQuerySchema.parse({ propertyId })).toEqual({
      propertyId,
      search: "",
      status: "all",
      sort: "created_desc",
      limit: 25,
      offset: 0,
    });
  });

  it("accepts supported ordering and rejects an unknown ordering", () => {
    expect(reservationListQuerySchema.parse({ propertyId, sort: "check_in_asc" }).sort).toBe("check_in_asc");
    expect(reservationListQuerySchema.safeParse({ propertyId, sort: "guest_name" }).success).toBe(false);
  });

  it("accepts a single-day stay filter and rejects a reversed range", () => {
    expect(reservationListQuerySchema.safeParse({ propertyId, from: "2026-09-08", to: "2026-09-08" }).success).toBe(true);
    expect(reservationListQuerySchema.safeParse({ propertyId, from: "2026-09-09", to: "2026-09-08" }).success).toBe(false);
  });
});

describe("dailyOperationsSummarySchema", () => {
  it("accepts a daily operation and room occupancy summary", () => {
    expect(dailyOperationsSummarySchema.safeParse({
      businessDate: "2026-09-09",
      operations: [],
      occupancy: {
        totalRooms: 12,
        inactiveRooms: 1,
        outOfServiceRooms: 1,
        sellableRooms: 10,
        occupiedRooms: 7,
        vacantRooms: 3,
        occupancyRate: 70,
      },
    }).success).toBe(true);
  });

  it("rejects an occupancy rate outside the percentage range", () => {
    expect(dailyOperationsSummarySchema.safeParse({
      businessDate: "2026-09-09",
      operations: [],
      occupancy: {
        totalRooms: 1,
        inactiveRooms: 0,
        outOfServiceRooms: 0,
        sellableRooms: 1,
        occupiedRooms: 1,
        vacantRooms: 0,
        occupancyRate: 101,
      },
    }).success).toBe(false);
  });
});
