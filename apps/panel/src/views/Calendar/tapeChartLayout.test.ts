import { describe, expect, it } from "vitest";

import { getTapeChartLaneLayout } from "./tapeChartLayout.js";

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
