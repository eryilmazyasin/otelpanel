import { describe, expect, it } from "vitest";

import { getSourcePerformanceReport } from "./source-performance.js";

describe("source performance report", () => {
  it("groups bookings and planned room nights by source", () => {
    const report = getSourcePerformanceReport("2026-09-01", "2026-09-30", [
      { id: "direct-1", source: "direct", status: "confirmed" },
      { id: "direct-2", source: "direct", status: "no_show" },
      { id: "ota-1", source: "booking_com", status: "cancelled" },
    ], [
      { bookingId: "direct-1", checkIn: "2026-09-03", checkOut: "2026-09-05" },
      { bookingId: "direct-1", checkIn: "2026-09-03", checkOut: "2026-09-04" },
      { bookingId: "direct-2", checkIn: "2026-09-07", checkOut: "2026-09-08" },
      { bookingId: "ota-1", checkIn: "2026-09-09", checkOut: "2026-09-12" },
    ]);

    expect(report.sources).toEqual([
      { source: "direct", bookingCount: 2, roomNightCount: 4, cancelledCount: 0, noShowCount: 1, lossRate: 50 },
      { source: "booking_com", bookingCount: 1, roomNightCount: 3, cancelledCount: 1, noShowCount: 0, lossRate: 100 },
    ]);
    expect(report.totals).toEqual({ bookingCount: 3, roomNightCount: 7, cancelledCount: 1, noShowCount: 1, lossRate: 66.7 });
  });

  it("groups an unrecognized stored source under other", () => {
    const report = getSourcePerformanceReport("2026-09-01", "2026-09-30", [
      { id: "legacy-1", source: "legacy_channel", status: "checked_out" },
    ], [{ bookingId: "legacy-1", checkIn: "2026-09-01", checkOut: "2026-09-02" }]);

    expect(report.sources[0]?.source).toBe("other");
    expect(report.totals.lossRate).toBe(0);
  });
});
