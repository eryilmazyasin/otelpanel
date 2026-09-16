import { describe, expect, it } from "vitest";

import { occupancyForecastQuerySchema, occupancyForecastSchema, openBalancesReportSchema, sourcePerformanceQuerySchema, sourcePerformanceReportSchema } from "./reports.js";

describe("occupancy forecast contracts", () => {
  it("defaults to seven days and limits the forecast range", () => {
    const propertyId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";
    expect(occupancyForecastQuerySchema.parse({ propertyId }).days).toBe(7);
    expect(occupancyForecastQuerySchema.safeParse({ propertyId, days: 30 }).success).toBe(true);
    expect(occupancyForecastQuerySchema.safeParse({ propertyId, days: 31 }).success).toBe(false);
  });

  it("accepts a valid expected occupancy response", () => {
    expect(occupancyForecastSchema.safeParse({
      businessDate: "2026-09-09",
      days: [{ date: "2026-09-09", sellableRooms: 10, reservedRooms: 7, availableRooms: 3, outOfServiceRooms: 1, occupancyRate: 70 }],
    }).success).toBe(true);
  });
});

describe("open balances report contract", () => {
  it("keeps receivables and guest credits as separate totals", () => {
    expect(openBalancesReportSchema.safeParse({
      currency: "TRY",
      receivableCount: 1,
      creditCount: 1,
      totalReceivableMinor: "250000",
      totalCreditMinor: "50000",
      items: [{
        folioId: "b231ead4-1a23-4f60-9d93-8e9f510d6200",
        bookingId: "e04dc97c-1c63-4ed3-bd72-296552833c56",
        confirmationCode: "OP-12345678",
        bookingStatus: "checked_out",
        primaryGuestName: "Test Misafir",
        roomNames: ["101"],
        checkIn: "2026-09-07",
        checkOut: "2026-09-09",
        balanceMinor: "250000",
      }],
    }).success).toBe(true);
  });
});

describe("source performance report contract", () => {
  it("requires an ordered, bounded date range", () => {
    const propertyId = "b231ead4-1a23-4f60-9d93-8e9f510d6200";
    expect(sourcePerformanceQuerySchema.safeParse({ propertyId, from: "2026-09-01", to: "2026-09-30" }).success).toBe(true);
    expect(sourcePerformanceQuerySchema.safeParse({ propertyId, from: "2026-09-30", to: "2026-09-01" }).success).toBe(false);
    expect(sourcePerformanceQuerySchema.safeParse({ propertyId, from: "2025-01-01", to: "2026-09-30" }).success).toBe(false);
  });

  it("accepts source totals and loss rates", () => {
    expect(sourcePerformanceReportSchema.safeParse({
      from: "2026-09-01",
      to: "2026-09-30",
      totals: { bookingCount: 2, roomNightCount: 5, cancelledCount: 1, noShowCount: 0, lossRate: 50 },
      sources: [{ source: "direct", bookingCount: 2, roomNightCount: 5, cancelledCount: 1, noShowCount: 0, lossRate: 50 }],
    }).success).toBe(true);
  });
});
