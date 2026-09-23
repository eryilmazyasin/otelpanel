import type { CancellationReason, FolioDisposition } from "@otelpanel/contracts";

import type { Booking } from "../../types.js";

export type CancellationDialogProps = {
  booking: Booking;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (input: { cancellationReason: CancellationReason; cancellationNote?: string; folioDisposition: FolioDisposition }) => void;
};
