import { describe, expect, it } from "vitest";

import type { BookingArrivalInput } from "./bookingArrival.types.js";
import { getBookingArrivalAttention } from "./bookingArrival.js";

const booking = (status: BookingArrivalInput["status"], checkIn: string): BookingArrivalInput => ({
  status,
  rooms: [{
    id: "booking-room",
    roomId: "room",
    roomName: "101",
    checkIn,
    checkOut: "2026-09-10",
    nightlyRateMinor: "0",
    baseNightlyRateMinor: "0",
    rateSource: "legacy",
    occupancyStatus: status,
  }],
});

describe("booking arrival attention", () => {
  it("marks a confirmed arrival on the business date", () => {
    expect(getBookingArrivalAttention(booking("confirmed", "2026-09-06"), "2026-09-06")?.kind).toBe("due_today");
  });

  it("marks a confirmed past arrival as overdue", () => {
    expect(getBookingArrivalAttention(booking("confirmed", "2026-09-05"), "2026-09-06")?.kind).toBe("overdue");
  });

  it("does not warn for future or checked-in reservations", () => {
    expect(getBookingArrivalAttention(booking("confirmed", "2026-09-07"), "2026-09-06")).toBeNull();
    expect(getBookingArrivalAttention(booking("checked_in", "2026-09-05"), "2026-09-06")).toBeNull();
  });

  it("waits for the latest room arrival date in a multi-room reservation", () => {
    const multiRoomBooking = booking("confirmed", "2026-09-05");
    multiRoomBooking.rooms.push({ ...multiRoomBooking.rooms[0]!, id: "second-booking-room", checkIn: "2026-09-07" });

    expect(getBookingArrivalAttention(multiRoomBooking, "2026-09-06")).toBeNull();
    expect(getBookingArrivalAttention(multiRoomBooking, "2026-09-07")?.kind).toBe("due_today");
  });
});
