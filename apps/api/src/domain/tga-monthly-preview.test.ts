import { describe, expect, it } from "vitest";

import { assembleTgaMonthlyStays } from "./tga-monthly-preview.js";

const bookingId = "550e8400-e29b-41d4-a716-446655440000";
const roomA = "650e8400-e29b-41d4-a716-446655440000";
const roomB = "750e8400-e29b-41d4-a716-446655440000";
const guestA = "850e8400-e29b-41d4-a716-446655440000";
const guestB = "950e8400-e29b-41d4-a716-446655440000";

describe("TGA monthly preview assembly", () => {
  it("builds a completed single-country stay", () => {
    const result = assembleTgaMonthlyStays("2026-09", [
      { id: roomA, bookingId, startedOn: "2026-09-10", endedOn: "2026-09-12" },
    ], [{ id: "a50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestA, actualStaySegmentId: roomA, nationalityCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-12" }]);
    expect(result.blockers).toEqual([]);
    expect(result.stays).toHaveLength(1);
    expect(result.stays[0]?.guestArrivals).toHaveLength(1);
  });

  it("blocks a physical room night with mixed-country guests", () => {
    const rows = [
      { id: "a50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestA, actualStaySegmentId: roomA, nationalityCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-12" },
      { id: "b50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestB, actualStaySegmentId: roomA, nationalityCode: "DEU", startedOn: "2026-09-10", endedOn: "2026-09-12" },
    ];
    const result = assembleTgaMonthlyStays("2026-09", [{ id: roomA, bookingId, startedOn: "2026-09-10", endedOn: "2026-09-12" }], rows);
    expect(result.blockers.some((item) => item.code === "AMBIGUOUS_ROOM_NIGHT_COUNTRY")).toBe(true);
    expect(result.stays).toHaveLength(0);
  });

  it("keeps a room move as one arrival while counting both physical segments", () => {
    const result = assembleTgaMonthlyStays("2026-09", [
      { id: roomA, bookingId, startedOn: "2026-09-10", endedOn: "2026-09-11" },
      { id: roomB, bookingId, startedOn: "2026-09-11", endedOn: "2026-09-12" },
    ], [
      { id: "a50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestA, actualStaySegmentId: roomA, nationalityCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-11" },
      { id: "b50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestA, actualStaySegmentId: roomB, nationalityCode: "TUR", startedOn: "2026-09-11", endedOn: "2026-09-12" },
    ]);
    expect(result.blockers).toEqual([]);
    expect(result.stays[0]?.guestArrivals).toHaveLength(1);
    expect(result.stays[0]?.roomStaySegments).toHaveLength(2);
  });

  it("blocks open actual segments", () => {
    const result = assembleTgaMonthlyStays("2026-09", [{ id: roomA, bookingId, startedOn: "2026-09-10", endedOn: null }], []);
    expect(result.blockers.map((item) => item.code)).toContain("OPEN_ROOM_SEGMENT");
  });

  it("retains an arrival for a zero-night same-day stay without room or person nights", () => {
    const result = assembleTgaMonthlyStays("2026-09", [{ id: roomA, bookingId, startedOn: "2026-09-10", endedOn: "2026-09-10" }], [{ id: "a50e8400-e29b-41d4-a716-446655440000", bookingId, bookingGuestId: guestA, actualStaySegmentId: roomA, nationalityCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-10" }]);
    expect(result.blockers).toEqual([]);
    expect(result.stays[0]?.guestArrivals).toHaveLength(1);
    expect(result.stays[0]?.guestNightSegments).toEqual([]);
    expect(result.stays[0]?.roomStaySegments).toEqual([]);
  });
});
