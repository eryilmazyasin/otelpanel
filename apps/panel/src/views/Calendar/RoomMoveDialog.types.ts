import type { RoomMoveReason } from "@otelpanel/contracts";

import type { Booking, Room } from "../../types.js";

export type AvailableRoom = {
  id: string;
  name: string;
  roomTypeId: string;
  roomTypeName: string;
};

export type RoomMoveReasonOption = {
  value: RoomMoveReason;
  label: string;
  disabled?: boolean;
};

export type RoomMovePricingRoom = Pick<Room, "roomTypeId" | "defaultNightlyRateMinor">;

export type RoomMoveInput = {
  bookingRoomId: string;
  targetRoomId: string;
  reason: RoomMoveReason;
  note?: string;
};

export type RoomMoveDialogProps = {
  booking: Booking;
  rooms: Room[];
  propertyId: string;
  businessDate: string;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (input: RoomMoveInput) => void;
};
