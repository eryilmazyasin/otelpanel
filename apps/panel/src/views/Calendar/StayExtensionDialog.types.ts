import type { Booking, Room } from "../../types.js";

export type StayExtensionRoomInput = {
  bookingRoomId: string;
  checkOut: string;
  nightlyRateMinor?: string;
  confirmZeroRate?: boolean;
};

export type StayExtensionRoomState = {
  selected: boolean;
  checkOut: string;
  nightlyRate: number | "";
  confirmZeroRate: boolean;
};

export type StayExtensionDialogProps = {
  booking: Booking;
  rooms: Room[];
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (rooms: StayExtensionRoomInput[]) => void;
};
