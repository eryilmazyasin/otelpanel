import type { FolioBalanceSummary } from "./folioBalance.types.js";

export type CheckoutConfirmationDialogProps = {
  action: "check-in" | "check-out";
  guestName: string;
  confirmationCode: string;
  roomNames: string[];
  isEarlyCheckout: boolean;
  folioSummary: FolioBalanceSummary | null;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};
