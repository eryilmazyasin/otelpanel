import { describe, expect, it } from "vitest";

import { getTapeChartFocusedScrollLeft, getTapeChartLaneLayout } from "./tapeChartLayout.js";

describe("getTapeChartLaneLayout", () => {
  it("places overlapping active and cancelled records on separate lanes", () => {
    const layout = getTapeChartLaneLayout([
      { id: "cancelled", starts: 0, ends: 2, isCancelled: true },
      { id: "active", starts: 0, ends: 3, isCancelled: false },
    ]);

    expect(layout.laneCount).toBe(2);
    expect(layout.placements.find((item) => item.id === "active")?.lane).toBe(0);
    expect(layout.placements.find((item) => item.id === "cancelled")?.lane).toBe(1);
  });

  it("reuses a lane for adjacent records", () => {
    const layout = getTapeChartLaneLayout([
      { id: "first", starts: 0, ends: 1, isCancelled: false },
      { id: "second", starts: 1, ends: 2, isCancelled: false },
    ]);

    expect(layout.laneCount).toBe(1);
    expect(layout.placements.map((item) => item.lane)).toEqual([0, 0]);
  });
});

describe("getTapeChartFocusedScrollLeft", () => {
  it("centers today inside the visible timeline area", () => {
    expect(getTapeChartFocusedScrollLeft(8, 14, 1_200, 160, 168)).toBe(844);
  });

  it("keeps today centered when it was near the end of the old fourteen-day period", () => {
    expect(getTapeChartFocusedScrollLeft(12, 21, 1_560, 160, 168)).toBe(1_304);
  });

  it("keeps the first day at the start and clamps the last day to the chart end", () => {
    expect(getTapeChartFocusedScrollLeft(0, 14, 1_200, 160, 168)).toBe(0);
    expect(getTapeChartFocusedScrollLeft(13, 14, 1_200, 160, 168)).toBe(1_208);
  });

  it("does not move when the focused day is outside the range", () => {
    expect(getTapeChartFocusedScrollLeft(-1, 14, 1_200, 160, 168)).toBe(0);
  });
});
