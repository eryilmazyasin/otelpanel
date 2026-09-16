import { describe, expect, it } from "vitest";

import { getOccupancyForecastSummary, getOccupancyTone } from "./occupancyPresentation.js";

describe("occupancy presentation", () => {
  it.each([
    [0, 0, "Satış yok"],
    [0, 10, "Boş"],
    [39.9, 10, "Düşük"],
    [40, 10, "Dengeli"],
    [70, 10, "Yüksek"],
    [90, 10, "Dolmak üzere"],
    [100, 10, "Dolu"],
  ])("maps %s percent across %s sellable rooms to %s", (rate, sellableRooms, label) => {
    expect(getOccupancyTone(rate, sellableRooms).label).toBe(label);
  });

  it("calculates a capacity-weighted average and highlights the busiest day", () => {
    const summary = getOccupancyForecastSummary([
      { date: "2026-09-16", sellableRooms: 10, reservedRooms: 5, availableRooms: 5, outOfServiceRooms: 1, occupancyRate: 50 },
      { date: "2026-09-17", sellableRooms: 5, reservedRooms: 4, availableRooms: 1, outOfServiceRooms: 0, occupancyRate: 80 },
    ]);

    expect(summary).toEqual({
      averageRate: 60,
      busiestDay: expect.objectContaining({ date: "2026-09-17" }),
      totalAvailableRoomNights: 6,
      totalReservedRoomNights: 9,
      totalSellableRoomNights: 15,
    });
  });
});
