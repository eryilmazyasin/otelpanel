import { describe, expect, it } from "vitest";

import { bookingSourceSchema, cancelBookingActionSchema, createBookingSchema, dailyOperationsSummarySchema, extendBookingStaySchema, moveBookingRoomSchema, noShowBookingActionSchema, reservationListItemSchema, reservationListQuerySchema, shortenBookingStaySchema, upcomingBookingSummarySchema } from "./bookings.js";

describe("bookingSourceSchema", () => {
  it("uses direct by default and rejects unsupported sources", () => {
    const booking = {
      propertyId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      rooms: [{ roomId: "e04dc97c-1c63-4ed3-bd72-296552833c56", checkIn: "2026-09-10", checkOut: "2026-09-11", nightlyRateMinor: "250000" }],
      primaryGuest: { roomId: "e04dc97c-1c63-4ed3-bd72-296552833c56", firstName: "Ayşe", lastName: "Yılmaz" },
    };

    expect(createBookingSchema.parse(booking).source).toBe("direct");
    expect(createBookingSchema.parse(booking).isImportantNote).toBe(false);
    expect(bookingSourceSchema.safeParse("social_media").success).toBe(false);
  });

  it("requires note content when the operational note is important", () => {
    const booking = {
      propertyId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      rooms: [{ roomId: "e04dc97c-1c63-4ed3-bd72-296552833c56", checkIn: "2026-09-10", checkOut: "2026-09-11", nightlyRateMinor: "250000" }],
      primaryGuest: { roomId: "e04dc97c-1c63-4ed3-bd72-296552833c56", firstName: "Ayşe", lastName: "Yılmaz" },
      isImportantNote: true,
    };

    expect(createBookingSchema.safeParse(booking).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...booking, notes: "Geç giriş yapacak" }).success).toBe(true);
  });
});

describe("cancelBookingActionSchema", () => {
  it("requires a cancellation reason", () => {
    expect(cancelBookingActionSchema.safeParse({ version: 1, folioDisposition: "keep_room_charges" }).success).toBe(false);
    expect(cancelBookingActionSchema.safeParse({ version: 1, cancellationReason: "guest_request" }).success).toBe(false);
  });

  it("accepts a known reason and trims the optional note", () => {
    expect(cancelBookingActionSchema.parse({
      version: 2,
      cancellationReason: "guest_request",
      cancellationNote: "  Misafir telefonla iptal etti.  ",
      folioDisposition: "keep_room_charges",
    })).toEqual({
      version: 2,
      cancellationReason: "guest_request",
      cancellationNote: "Misafir telefonla iptal etti.",
      folioDisposition: "keep_room_charges",
    });
  });

  it("rejects cancellation notes longer than 500 characters", () => {
    expect(cancelBookingActionSchema.safeParse({
      version: 1,
      cancellationReason: "other",
      cancellationNote: "a".repeat(501),
      folioDisposition: "keep_room_charges",
    }).success).toBe(false);
  });
});

describe("noShowBookingActionSchema", () => {
  it("requires an explicit folio disposition", () => {
    expect(noShowBookingActionSchema.safeParse({ version: 1 }).success).toBe(false);
    expect(noShowBookingActionSchema.parse({ version: 1, folioDisposition: "reverse_room_charges" })).toEqual({
      version: 1,
      folioDisposition: "reverse_room_charges",
    });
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
    expect(moveBookingRoomSchema.safeParse({
      version: 4,
      bookingRoomId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      targetRoomId: "e04dc97c-1c63-4ed3-bd72-296552833c56",
      reason: "complimentary_upgrade",
    }).success).toBe(true);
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
      source: "all",
      sort: "created_desc",
      limit: 25,
      offset: 0,
    });
  });

  it("accepts supported ordering and rejects an unknown ordering", () => {
    expect(reservationListQuerySchema.parse({ propertyId, sort: "check_in_asc" }).sort).toBe("check_in_asc");
    expect(reservationListQuerySchema.safeParse({ propertyId, sort: "guest_name" }).success).toBe(false);
  });

  it("accepts supported source filters and rejects an unknown source", () => {
    expect(reservationListQuerySchema.parse({ propertyId, source: "booking_com" }).source).toBe("booking_com");
    expect(reservationListQuerySchema.safeParse({ propertyId, source: "social_media" }).success).toBe(false);
  });

  it("accepts a single-day stay filter and rejects a reversed range", () => {
    expect(reservationListQuerySchema.safeParse({ propertyId, from: "2026-09-08", to: "2026-09-08" }).success).toBe(true);
    expect(reservationListQuerySchema.safeParse({ propertyId, from: "2026-09-09", to: "2026-09-08" }).success).toBe(false);
  });

  it("accepts a planned-arrival range and rejects reversed dates", () => {
    expect(reservationListQuerySchema.safeParse({ propertyId, arrivalFrom: "2026-09-09", arrivalTo: "2026-09-15" }).success).toBe(true);
    expect(reservationListQuerySchema.safeParse({ propertyId, arrivalFrom: "2026-09-15", arrivalTo: "2026-09-09" }).success).toBe(false);
  });

  it("accepts a planned-departure range and rejects reversed dates", () => {
    expect(reservationListQuerySchema.safeParse({ propertyId, departureFrom: "2026-09-09", departureTo: "2026-09-15" }).success).toBe(true);
    expect(reservationListQuerySchema.safeParse({ propertyId, departureFrom: "2026-09-15", departureTo: "2026-09-09" }).success).toBe(false);
  });
});

describe("reservationListItemSchema", () => {
  it("includes the primary guest contact snapshot", () => {
    expect(reservationListItemSchema.parse({
      id: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
      confirmationCode: "OP-260001",
      status: "confirmed",
      currency: "TRY",
      source: "direct",
      primaryGuestName: "Ayşe Yılmaz",
      primaryGuestPhone: "05550000000",
      primaryGuestEmail: "ayse@example.com",
      notes: "Bebek yatağı hazırlanacak",
      isImportantNote: true,
      roomNames: ["101"],
      guestCount: 1,
      folioBalanceMinor: "125000",
      checkIn: "2026-09-10",
      checkOut: "2026-09-12",
    })).toMatchObject({
      primaryGuestPhone: "05550000000",
      primaryGuestEmail: "ayse@example.com",
      isImportantNote: true,
      folioBalanceMinor: "125000",
    });
  });
});

describe("upcomingBookingSummarySchema", () => {
  it("requires a complete seven-day arrival summary", () => {
    const days = Array.from({ length: 7 }, (_, index) => ({
      date: `2026-09-${String(10 + index).padStart(2, "0")}`,
      bookingCount: index,
      departureRoomCount: index,
      departureBookingCount: index,
    }));

    expect(upcomingBookingSummarySchema.safeParse({ businessDate: "2026-09-10", days, sevenDayDepartureBookingCount: 12 }).success).toBe(true);
    expect(upcomingBookingSummarySchema.safeParse({ businessDate: "2026-09-10", days: days.slice(0, 6), sevenDayDepartureBookingCount: 12 }).success).toBe(false);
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
