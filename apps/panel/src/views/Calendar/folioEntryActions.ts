import type { FolioEntry } from "../../types.js";

export const canReverseFolioEntry = (
  entry: FolioEntry,
  canManageFinances: boolean,
  isFolioClosed: boolean,
) => canManageFinances && !isFolioClosed && entry.type === "extra" && !entry.isReversed;
