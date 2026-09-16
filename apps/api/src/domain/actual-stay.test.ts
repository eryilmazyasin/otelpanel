import { describe, expect, it } from "vitest";

import { getActualStayDates } from "./actual-stay.js";

describe("actual stay segments", () => {
  it("counts actual check-in dates instead of planned arrival dates", () => {
    expect(getActualStayDates([{ startedOn: "2026-09-16", endedOn: "2026-09-19" }])).toEqual([
      "2026-09-16", "2026-09-17", "2026-09-18",
    ]);
  });

  it("does not create nights after an early checkout", () => {
    expect(getActualStayDates([{ startedOn: "2026-09-16", endedOn: "2026-09-18" }])).not.toContain("2026-09-18");
  });

  it("deduplicates the move date when segments meet on the same business day", () => {
    expect(getActualStayDates([
      { startedOn: "2026-09-14", endedOn: "2026-09-16" },
      { startedOn: "2026-09-16", endedOn: "2026-09-19" },
    ])).toEqual(["2026-09-14", "2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18"]);
  });

  it("keeps multi-room guest nationality snapshots on their own actual ranges", () => {
    const guestSegments = [
      { actualStaySegmentId: "room-a", nationalityCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-12" },
      { actualStaySegmentId: "room-b", nationalityCode: "DEU", startedOn: "2026-09-10", endedOn: "2026-09-12" },
    ];
    expect(new Set(guestSegments.map((segment) => segment.nationalityCode))).toEqual(new Set(["TUR", "DEU"]));
    expect(getActualStayDates(guestSegments)).toEqual(["2026-09-10", "2026-09-11"]);
  });

  it("proves move and checkout guest segments are half-open and non-duplicating", () => {
    const oldSegment = { startedOn: "2026-09-10", endedOn: "2026-09-12" };
    const movedSegment = { startedOn: "2026-09-12", endedOn: "2026-09-14" };
    expect(getActualStayDates([oldSegment, movedSegment])).toEqual(["2026-09-10", "2026-09-11", "2026-09-12", "2026-09-13"]);
    const checkedOutSegment = { startedOn: "2026-09-12", endedOn: "2026-09-13" };
    expect(getActualStayDates([oldSegment, checkedOutSegment])).not.toContain("2026-09-13");
  });
});
