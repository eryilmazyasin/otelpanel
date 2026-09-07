import { describe, expect, it } from "vitest";

import type { BookingOperation } from "@otelpanel/contracts";

import { getOperationsList } from "./operationsList.js";

const operations: BookingOperation[] = [
  { bookingId: "00000000-0000-4000-8000-000000000001", version: 1, confirmationCode: "OP-AYSE", status: "confirmed", kind: "arrival_today", scheduledDate: "2026-09-07", primaryGuestName: "Ayşe Yılmaz", roomNames: ["101"], currency: "TRY", folioBalanceMinor: "0", missingIdentityGuestCount: 0, unreadyRoomNames: [] },
  { bookingId: "00000000-0000-4000-8000-000000000002", version: 1, confirmationCode: "OP-MERT", status: "checked_in", kind: "departure_overdue", scheduledDate: "2026-09-06", primaryGuestName: "Mert Kaya", roomNames: ["205"], currency: "TRY", folioBalanceMinor: "0", missingIdentityGuestCount: 0, unreadyRoomNames: [] },
];

describe("operations list", () => {
  it("calculates filter counts and filters overdue operations", () => {
    const result = getOperationsList(operations, "overdue", "");

    expect(result.counts).toEqual({ all: 2, overdue: 1, arrivals: 1, departures: 1 });
    expect(result.items.map((item) => item.confirmationCode)).toEqual(["OP-MERT"]);
  });

  it("searches by guest, confirmation code, or room", () => {
    expect(getOperationsList(operations, "all", "ayşe").items).toHaveLength(1);
    expect(getOperationsList(operations, "all", "OP-MERT").items).toHaveLength(1);
    expect(getOperationsList(operations, "all", "101").items).toHaveLength(1);
  });
});
