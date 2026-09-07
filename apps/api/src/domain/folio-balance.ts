import type { folioEntries } from "@otelpanel/db";

export const getSignedFolioAmount = (
  type: typeof folioEntries.$inferSelect.type,
  amount: bigint,
) => (type === "payment" || type === "discount" || type === "reversal" ? -amount : amount);
