import { describe, expect, it } from "vitest";

import type { Room } from "../../types.js";
import { getReservationRoomOptions, hasValidReservationDates, isReservationRoomVerified } from "./reservationAvailability.js";

const rooms = [
  { id: "room-1", name: "101", roomTypeName: "Standart" },
  { id: "room-2", name: "102", roomTypeName: "Standart" },
  { id: "room-3", name: "201", roomTypeName: "Deluxe" },
] as Room[];

const availableRooms = rooms.map(({ id, name, roomTypeName }) => ({ id, name, roomTypeId: id, roomTypeName }));

describe("reservation room availability", () => {
  it("validates a non-empty stay date range", () => {
    expect(hasValidReservationDates("2026-09-10", "2026-09-12")).toBe(true);
    expect(hasValidReservationDates("2026-09-12", "2026-09-12")).toBe(false);
    expect(hasValidReservationDates("", "2026-09-12")).toBe(false);
  });

  it("intersects endpoint rooms with existing rooms and excludes other draft selections", () => {
    const options = getReservationRoomOptions({
      rooms,
      availableRooms: [availableRooms[0]!, { ...availableRooms[2]!, id: "missing-room" }],
      selectedRoomIds: ["room-1", "room-2"],
      currentRoomId: "room-2",
    });

    expect(options).toEqual([{ value: "room-2", label: "102 · Standart" }]);
  });

  it("keeps the current selection visible until a successful query proves it unavailable", () => {
    expect(getReservationRoomOptions({ rooms, availableRooms: [], selectedRoomIds: ["room-1"], currentRoomId: "room-1" })).toEqual([
      { value: "room-1", label: "101 · Standart" },
    ]);
    expect(isReservationRoomVerified("room-1", availableRooms)).toBe(true);
    expect(isReservationRoomVerified("room-1", [])).toBe(false);
  });
});
