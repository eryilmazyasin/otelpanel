import { describe, expect, it } from "vitest";

import { getUpcomingBookingSummary } from "./upcoming-bookings.js";

describe("getUpcomingBookingSummary", () => {
  it("counts planned arrivals by business date across seven days", () => {
    const summary = getUpcomingBookingSummary([
      { bookingId: "today-1", bookingStatus: "confirmed", checkIn: "2026-09-10", checkOut: "2026-09-11" },
      { bookingId: "today-2", bookingStatus: "confirmed", checkIn: "2026-09-10", checkOut: "2026-09-12" },
      { bookingId: "tomorrow", bookingStatus: "confirmed", checkIn: "2026-09-11", checkOut: "2026-09-13" },
      { bookingId: "multi-room", bookingStatus: "confirmed", checkIn: "2026-09-12", checkOut: "2026-09-16" },
      { bookingId: "multi-room", bookingStatus: "confirmed", checkIn: "2026-09-16", checkOut: "2026-09-16" },
      { bookingId: "occupied", bookingStatus: "checked_in", checkIn: "2026-09-09", checkOut: "2026-09-11" },
      { bookingId: "outside-range", bookingStatus: "confirmed", checkIn: "2026-09-17", checkOut: "2026-09-18" },
    ], "2026-09-10");

    expect(summary.days).toHaveLength(7);
    expect(summary.days.map((day) => day.bookingCount)).toEqual([2, 1, 0, 0, 0, 0, 1]);
    expect(summary.days.map((day) => day.departureRoomCount)).toEqual([0, 2, 1, 1, 0, 0, 2]);
    expect(summary.days.map((day) => day.departureBookingCount)).toEqual([0, 2, 1, 1, 0, 0, 1]);
    expect(summary.sevenDayDepartureBookingCount).toBe(5);
  });
});
