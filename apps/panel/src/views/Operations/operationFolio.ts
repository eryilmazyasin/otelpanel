import type { BookingOperation } from "@otelpanel/contracts";

import { getFolioBalanceSummary, hasNonZeroFolioBalance } from "../Calendar/folioBalance.js";
import type { FolioBalanceSummary } from "../Calendar/folioBalance.types.js";

export const getOperationFolioSummary = (
  operation: BookingOperation,
): FolioBalanceSummary | null => {
  if (operation.status !== "checked_in") return null;
  return getFolioBalanceSummary(operation.folioBalanceMinor, operation.currency);
};

export const requiresCheckoutBalanceConfirmation = (operation: BookingOperation) => (
  hasNonZeroFolioBalance(operation.folioBalanceMinor)
);
