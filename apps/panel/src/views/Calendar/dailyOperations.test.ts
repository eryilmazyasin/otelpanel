import { describe, expect, it } from "vitest";

import type { BookingOperation } from "@otelpanel/contracts";

import { getDailyOperationsOverview } from "./dailyOperationsOverview.js";

const operation = (bookingId: string, kind: BookingOperation["kind"], scheduledDate: string): BookingOperation => ({
  bookingId,
  version: 1,
  confirmationCode: `OP-${bookingId}`,
  status: kind.startsWith("arrival") ? "confirmed" : "checked_in",
  kind,
  scheduledDate,
  primaryGuestName: "Test Misafir",
  primaryGuestPhone: "05550000000",
  roomNames: ["101"],
  currency: "TRY",
  folioBalanceMinor: "0",
  missingIdentityGuestCount: 0,
  unreadyRoomNames: [],
  notes: null,
  isImportantNote: false,
});

describe("daily operations overview", () => {
  it("counts every operation while limiting the preview", () => {
    const overview = getDailyOperationsOverview([
      operation("00000000-0000-4000-8000-000000000001", "arrival_today", "2026-09-07"),
      operation("00000000-0000-4000-8000-000000000002", "arrival_today", "2026-09-07"),
      operation("00000000-0000-4000-8000-000000000003", "departure_today", "2026-09-07"),
      operation("00000000-0000-4000-8000-000000000004", "arrival_overdue", "2026-09-06"),
      operation("00000000-0000-4000-8000-000000000005", "departure_overdue", "2026-09-05"),
    ]);

    expect(overview.counts).toEqual({ arrival_today: 2, arrival_overdue: 1, departure_today: 1, departure_overdue: 1 });
    expect(overview.priorityOperations).toHaveLength(3);
    expect(overview.remainingCount).toBe(2);
  });

  it("prioritizes overdue departures and arrivals before today's work", () => {
    const overview = getDailyOperationsOverview([
      operation("00000000-0000-4000-8000-000000000001", "arrival_today", "2026-09-07"),
      operation("00000000-0000-4000-8000-000000000002", "arrival_overdue", "2026-09-06"),
      operation("00000000-0000-4000-8000-000000000003", "departure_overdue", "2026-09-06"),
    ]);

    expect(overview.priorityOperations.map((item) => item.kind)).toEqual([
      "departure_overdue",
      "arrival_overdue",
      "arrival_today",
    ]);
  });
});
