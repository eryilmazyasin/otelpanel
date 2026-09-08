import type { Booking } from "../../types.js";

export type StayExtensionRoomInput = {
  bookingRoomId: string;
  checkOut: string;
};

export type StayExtensionRoomState = {
  selected: boolean;
  checkOut: string;
};

export type StayExtensionDialogProps = {
  booking: Booking;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (rooms: StayExtensionRoomInput[]) => void;
};
