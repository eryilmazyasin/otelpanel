import type { folioEntries } from "@otelpanel/db";

type FolioReversalEntry = Pick<typeof folioEntries.$inferSelect, "id" | "type" | "reversesEntryId">;

export const getReversedFolioEntryIds = (entries: readonly FolioReversalEntry[]) => new Set(
  entries
    .filter((entry) => entry.type === "reversal" && entry.reversesEntryId)
    .map((entry) => entry.reversesEntryId as string),
);

export const getFolioEntryReversalState = (
  target: FolioReversalEntry,
  entries: readonly FolioReversalEntry[],
): "eligible" | "unsupported" | "already_reversed" => {
  if (target.type !== "extra") return "unsupported";
  return getReversedFolioEntryIds(entries).has(target.id) ? "already_reversed" : "eligible";
};
