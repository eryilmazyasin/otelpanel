import { describe, expect, it } from "vitest";

import type { BookingOperation } from "@otelpanel/contracts";

import { getArrivalReadiness } from "./operationReadiness.js";

const arrival = (overrides: Partial<BookingOperation> = {}): BookingOperation => ({
  bookingId: "00000000-0000-4000-8000-000000000001",
  version: 1,
  confirmationCode: "OP-READY",
  status: "confirmed",
  kind: "arrival_today",
  scheduledDate: "2026-09-07",
  primaryGuestName: "Hazır Misafir",
  primaryGuestPhone: "05550000000",
  roomNames: ["101"],
  currency: "TRY",
  folioBalanceMinor: "0",
  missingIdentityGuestCount: 0,
  unreadyRoomNames: [],
  notes: null,
  isImportantNote: false,
  ...overrides,
});

describe("operation arrival readiness", () => {
  it("marks an arrival ready when identities and rooms are ready", () => {
    expect(getArrivalReadiness(arrival())?.isReady).toBe(true);
  });

  it("reports identity and room preparation warnings", () => {
    expect(getArrivalReadiness(arrival({ missingIdentityGuestCount: 2, unreadyRoomNames: ["101", "102"] }))).toEqual({
      isReady: false,
      missingIdentityGuestCount: 2,
      unreadyRoomNames: ["101", "102"],
    });
  });

  it("does not produce arrival readiness for departures", () => {
    expect(getArrivalReadiness(arrival({ status: "checked_in", kind: "departure_today" }))).toBeNull();
  });
});
