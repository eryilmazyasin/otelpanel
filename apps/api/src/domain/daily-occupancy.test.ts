import { describe, expect, it } from "vitest";

import { getDailyOccupancyTotals } from "./daily-occupancy.js";

describe("daily occupancy totals", () => {
  it("excludes inactive and out-of-service rooms from sellable capacity", () => {
    expect(getDailyOccupancyTotals({
      totalRoomCount: 6,
      activeRoomIds: ["101", "102", "103", "104", "105"],
      outOfServiceRoomIds: ["105"],
      occupiedRoomIds: ["101", "102"],
    })).toEqual({
      totalRooms: 6,
      inactiveRooms: 1,
      outOfServiceRooms: 1,
      sellableRooms: 4,
      occupiedRooms: 2,
      vacantRooms: 2,
      occupancyRate: 50,
    });
  });

  it("deduplicates room records and ignores occupied rooms outside sellable capacity", () => {
    expect(getDailyOccupancyTotals({
      totalRoomCount: 3,
      activeRoomIds: ["101", "102", "103"],
      outOfServiceRoomIds: ["103", "103"],
      occupiedRoomIds: ["101", "101", "103", "999"],
    })).toMatchObject({
      sellableRooms: 2,
      occupiedRooms: 1,
      vacantRooms: 1,
      occupancyRate: 50,
    });
  });

  it("returns a zero rate when no room is sellable", () => {
    expect(getDailyOccupancyTotals({
      totalRoomCount: 2,
      activeRoomIds: ["101"],
      outOfServiceRoomIds: ["101"],
      occupiedRoomIds: [],
    })).toMatchObject({ sellableRooms: 0, occupiedRooms: 0, vacantRooms: 0, occupancyRate: 0 });
  });
});
