import { describe, expect, it } from "vitest";

import { getSameDayTurnoverRooms } from "./same-day-turnover.js";
import type { SameDayTurnoverCandidate } from "./same-day-turnover.types.js";

const candidate = (overrides: Partial<SameDayTurnoverCandidate>): SameDayTurnoverCandidate => ({
  roomId: "00000000-0000-4000-8000-000000000001",
  roomName: "101",
  housekeepingStatus: "dirty",
  bookingId: "00000000-0000-4000-8000-000000000010",
  confirmationCode: "OP-OUT",
  bookingStatus: "checked_in",
  occupancyStatus: "checked_in",
  checkIn: "2026-09-07",
  checkOut: "2026-09-09",
  ...overrides,
});

describe("getSameDayTurnoverRooms", () => {
  it("aynı odadaki bugünkü çıkış ile bekleyen bugünkü girişi eşleştirir", () => {
    const result = getSameDayTurnoverRooms([
      candidate({}),
      candidate({
        bookingId: "00000000-0000-4000-8000-000000000020",
        confirmationCode: "OP-IN",
        bookingStatus: "confirmed",
        occupancyStatus: "confirmed",
        checkIn: "2026-09-09",
        checkOut: "2026-09-11",
      }),
    ], "2026-09-09");

    expect(result).toEqual([expect.objectContaining({
      roomName: "101",
      housekeepingStatus: "dirty",
      departureConfirmationCode: "OP-OUT",
      arrivalConfirmationCode: "OP-IN",
    })]);
  });

  it("çıkış tamamlandıktan sonra yeni giriş beklerken önceliği korur", () => {
    const result = getSameDayTurnoverRooms([
      candidate({ bookingStatus: "checked_out", occupancyStatus: "checked_out" }),
      candidate({
        bookingId: "00000000-0000-4000-8000-000000000020",
        bookingStatus: "confirmed",
        occupancyStatus: "confirmed",
        checkIn: "2026-09-09",
        checkOut: "2026-09-11",
      }),
    ], "2026-09-09");

    expect(result).toHaveLength(1);
  });

  it("iptal edilen girişleri ve farklı odalardaki kayıtları eşleştirmez", () => {
    const result = getSameDayTurnoverRooms([
      candidate({}),
      candidate({
        roomId: "00000000-0000-4000-8000-000000000002",
        bookingId: "00000000-0000-4000-8000-000000000020",
        bookingStatus: "confirmed",
        occupancyStatus: "confirmed",
        checkIn: "2026-09-09",
      }),
      candidate({
        bookingId: "00000000-0000-4000-8000-000000000030",
        bookingStatus: "cancelled",
        occupancyStatus: "cancelled",
        checkIn: "2026-09-09",
      }),
    ], "2026-09-09");

    expect(result).toEqual([]);
  });
});
