import { describe, expect, it } from "vitest";

import { createRoomOutOfServiceSchema, roomHousekeepingHistoryEntrySchema, seasonalRateInputSchema, seasonalRateUpdateSchema, updateHousekeepingSchema } from "./rooms.js";

const seasonalRate = {
  propertyId: "9db79229-da02-4816-a241-915417e61d70",
  roomTypeId: "a1b2c3d4-e5f6-4789-9012-345678901234",
  name: "Yaz",
  startsOn: "2026-06-01",
  endsOn: "2026-09-01",
  weekdayNightlyRateMinor: 250000n,
  weekendNightlyRateMinor: 300000n,
};

describe("seasonal rate schemas", () => {
  it("accepts a half-open date range and nonnegative minor rates", () => {
    expect(seasonalRateInputSchema.safeParse(seasonalRate).success).toBe(true);
    expect(seasonalRateUpdateSchema.safeParse({ endsOn: "2026-09-15" }).success).toBe(true);
  });

  it("rejects an empty or reversed date range", () => {
    expect(seasonalRateInputSchema.safeParse({ ...seasonalRate, endsOn: "2026-06-01" }).success).toBe(false);
    expect(seasonalRateInputSchema.safeParse({ ...seasonalRate, weekdayNightlyRateMinor: -1n }).success).toBe(false);
  });
});

describe("createRoomOutOfServiceSchema", () => {
  it("accepts a valid half-open date range and trims its reason", () => {
    expect(createRoomOutOfServiceSchema.parse({
      startsOn: "2026-09-10",
      endsOn: "2026-09-12",
      reason: "  Klima bakımı  ",
    })).toEqual({ startsOn: "2026-09-10", endsOn: "2026-09-12", reason: "Klima bakımı" });
  });

  it("rejects an empty reason and a non-positive date range", () => {
    expect(createRoomOutOfServiceSchema.safeParse({ startsOn: "2026-09-10", endsOn: "2026-09-10", reason: "Bakım" }).success).toBe(false);
    expect(createRoomOutOfServiceSchema.safeParse({ startsOn: "2026-09-10", endsOn: "2026-09-12", reason: " " }).success).toBe(false);
  });
});

describe("updateHousekeepingSchema", () => {
  it("accepts cleaning workflow statuses", () => {
    expect(updateHousekeepingSchema.safeParse({ status: "dirty", note: "  Havlu eksik  " }).data).toEqual({ status: "dirty", note: "Havlu eksik" });
    expect(updateHousekeepingSchema.safeParse({ status: "in_progress" }).success).toBe(true);
    expect(updateHousekeepingSchema.safeParse({ status: "clean", note: null }).success).toBe(true);
    expect(updateHousekeepingSchema.safeParse({ status: "inspected" }).success).toBe(true);
  });

  it("rejects inventory status updates from the housekeeping workflow", () => {
    expect(updateHousekeepingSchema.safeParse({ status: "out_of_service" }).success).toBe(false);
  });
});

describe("roomHousekeepingHistoryEntrySchema", () => {
  it("accepts a serialized housekeeping history entry", () => {
    expect(roomHousekeepingHistoryEntrySchema.safeParse({
      id: "9db79229-da02-4816-a241-915417e61d70",
      fromStatus: "dirty",
      toStatus: "clean",
      note: "Oda hazır",
      actorName: "Demo Yönetici",
      createdAt: "2026-09-08T14:30:00.000Z",
    }).success).toBe(true);
  });
});
