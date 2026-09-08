import { describe, expect, it } from "vitest";

import { createRoomOutOfServiceSchema, roomHousekeepingHistoryEntrySchema, updateHousekeepingSchema } from "./rooms.js";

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
