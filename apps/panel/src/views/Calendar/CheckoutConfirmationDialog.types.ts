import type { FolioBalanceSummary } from "./folioBalance.types.js";

export type CheckoutConfirmationDialogProps = {
  guestName: string;
  isEarlyCheckout: boolean;
  folioSummary: FolioBalanceSummary | null;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};
