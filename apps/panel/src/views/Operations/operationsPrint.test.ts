import { describe, expect, it } from "vitest";

import type { BookingOperation } from "@otelpanel/contracts";

import { getPrintableOperations, resolveOperationsPrintKind } from "./operationsPrint.js";

const operation = (kind: BookingOperation["kind"], roomName: string): BookingOperation => ({
  bookingId: crypto.randomUUID(),
  version: 1,
  confirmationCode: `OP-${roomName}`,
  status: kind.startsWith("arrival") ? "confirmed" : "checked_in",
  kind,
  scheduledDate: "2026-09-09",
  primaryGuestName: "Test Misafir",
  primaryGuestPhone: "05550000000",
  roomNames: [roomName],
  currency: "TRY",
  folioBalanceMinor: "0",
  missingIdentityGuestCount: 0,
  unreadyRoomNames: [],
  notes: null,
  isImportantNote: false,
});

describe("operations print", () => {
  it("prints only today's selected operation kind and orders rooms naturally", () => {
    const operations = [
      operation("arrival_today", "101"),
      operation("departure_today", "201"),
      operation("arrival_overdue", "102"),
      operation("arrival_today", "12"),
    ];

    expect(getPrintableOperations(operations, "arrivals").map((item) => item.roomNames[0])).toEqual(["12", "101"]);
    expect(getPrintableOperations(operations, "departures").map((item) => item.roomNames[0])).toEqual(["201"]);
  });

  it("rejects unknown print kinds", () => {
    expect(resolveOperationsPrintKind("arrivals")).toBe("arrivals");
    expect(resolveOperationsPrintKind("other")).toBeNull();
  });
});
