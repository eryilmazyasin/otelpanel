import type { Room } from "../../types.js";

import type { AvailableRoom } from "./RoomMoveDialog.types.js";

export const reservationAvailabilityQueryKey = (propertyId: string, checkIn: string, checkOut: string) => (
  ["reservation-room-availability", propertyId, checkIn, checkOut] as const
);

export const hasValidReservationDates = (checkIn: string, checkOut: string) => Boolean(checkIn && checkOut && checkOut > checkIn);

type ReservationRoomOptionsInput = {
  rooms: Room[];
  availableRooms: AvailableRoom[];
  selectedRoomIds: string[];
  currentRoomId: string;
};

export const getReservationRoomOptions = ({ rooms, availableRooms, selectedRoomIds, currentRoomId }: ReservationRoomOptionsInput) => {
  const availableIds = new Set(availableRooms.map((room) => room.id));
  const otherSelectedRoomIds = new Set(selectedRoomIds.filter((roomId) => roomId && roomId !== currentRoomId));

  return rooms
    .filter((room) => (availableIds.has(room.id) || room.id === currentRoomId) && !otherSelectedRoomIds.has(room.id))
    .map((room) => ({ value: room.id, label: `${room.name} · ${room.roomTypeName}` }));
};

export const isReservationRoomVerified = (roomId: string, availableRooms: AvailableRoom[] | undefined) => (
  Boolean(roomId && availableRooms?.some((room) => room.id === roomId))
);
