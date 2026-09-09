import { describe, expect, it } from "vitest";

import { getUpcomingBookingSummary } from "./upcoming-bookings.js";

describe("getUpcomingBookingSummary", () => {
  it("counts planned arrivals by business date across seven days", () => {
    const summary = getUpcomingBookingSummary([
      "2026-09-10",
      "2026-09-10",
      "2026-09-11",
      "2026-09-16",
      "2026-09-17",
    ], "2026-09-10");

    expect(summary.days).toHaveLength(7);
    expect(summary.days.map((day) => day.bookingCount)).toEqual([2, 1, 0, 0, 0, 0, 1]);
  });
});
