import type { Booking } from "../../types.js";

export type NoShowDialogProps = {
  booking: Booking;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};
