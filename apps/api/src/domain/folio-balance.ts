import type { folioEntries } from "@otelpanel/db";

type FolioBalanceEntry = Pick<typeof folioEntries.$inferSelect, "type" | "amountMinor">;

export const getSignedFolioAmount = (
  type: typeof folioEntries.$inferSelect.type,
  amount: bigint,
) => (type === "payment" || type === "discount" || type === "reversal" ? -amount : amount);

export const getFolioBalance = (entries: readonly FolioBalanceEntry[]) => entries.reduce(
  (balance, entry) => balance + getSignedFolioAmount(entry.type, entry.amountMinor),
  0n,
);

export const shouldCloseDepartedFolio = (entries: readonly FolioBalanceEntry[]) => getFolioBalance(entries) === 0n;

export const getRefundableFolioAmount = (entries: readonly FolioBalanceEntry[]) => {
  // İade yalnızca gerçekten tahsil edilmiş ve daha önce iade edilmemiş tutardan yapılabilir.
  const refundableAmount = entries.reduce((total, entry) => {
    if (entry.type === "payment") return total + entry.amountMinor;
    if (entry.type === "refund") return total - entry.amountMinor;
    return total;
  }, 0n);
  return refundableAmount > 0n ? refundableAmount : 0n;
};
