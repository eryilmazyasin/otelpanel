import type { folioEntries } from "@otelpanel/db";

import { getFolioBalance } from "./folio-balance.js";
import { getReversedFolioEntryIds } from "./folio-reversal.js";

export type FolioDispositionEntry = Pick<typeof folioEntries.$inferSelect, "id" | "type" | "amountMinor" | "reversesEntryId" | "description">;

export const getActiveRoomCharges = (entries: readonly FolioDispositionEntry[]) => {
  const reversedEntryIds = getReversedFolioEntryIds(entries);
  return entries.filter((entry) => entry.type === "room_charge" && !reversedEntryIds.has(entry.id));
};

export const getFolioDispositionSummary = (
  entries: readonly FolioDispositionEntry[],
  disposition: "reverse_room_charges" | "keep_room_charges",
) => {
  const activeRoomCharges = disposition === "reverse_room_charges" ? getActiveRoomCharges(entries) : [];
  const reversedAmountMinor = activeRoomCharges.reduce((total, entry) => total + entry.amountMinor, 0n);
  const resultingEntries = disposition === "reverse_room_charges"
    ? [...entries, ...activeRoomCharges.map((entry) => ({ type: "reversal" as const, amountMinor: entry.amountMinor }))]
    : entries;

  return {
    activeRoomCharges,
    reversedCount: activeRoomCharges.length,
    reversedAmountMinor,
    resultingBalanceMinor: getFolioBalance(resultingEntries),
  };
};
