import { describe, expect, it } from "vitest";

import { occupancyForecastQuerySchema, occupancyForecastSchema } from "./reports.js";

describe("occupancy forecast contracts", () => {
  it("defaults to seven days and limits the forecast range", () => {
    const propertyId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";
    expect(occupancyForecastQuerySchema.parse({ propertyId }).days).toBe(7);
    expect(occupancyForecastQuerySchema.safeParse({ propertyId, days: 15 }).success).toBe(false);
  });

  it("accepts a valid expected occupancy response", () => {
    expect(occupancyForecastSchema.safeParse({
      businessDate: "2026-09-09",
      days: [{ date: "2026-09-09", sellableRooms: 10, reservedRooms: 7, availableRooms: 3, outOfServiceRooms: 1, occupancyRate: 70 }],
    }).success).toBe(true);
  });
});
