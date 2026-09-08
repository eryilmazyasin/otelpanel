import type { StayShorteningFolioAdjustment } from "@otelpanel/contracts";

import type { Booking } from "../../types.js";

export type StayShorteningRoomInput = {
  bookingRoomId: string;
  checkOut: string;
};

export type StayShorteningRoomState = {
  selected: boolean;
  checkOut: string;
};

export type StayShorteningInput = {
  rooms: StayShorteningRoomInput[];
  folioAdjustment: StayShorteningFolioAdjustment;
};

export type StayShorteningDialogProps = {
  booking: Booking;
  businessDate: string;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (input: StayShorteningInput) => void;
};
