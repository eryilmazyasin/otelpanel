import type { FolioChargeCategory } from "./FolioPanel.types.js";

export const folioChargeCategoryLabels = {
  minibar: "Minibar",
  restaurant: "Restoran",
  other: "Diğer",
} satisfies Record<FolioChargeCategory, string>;

export const folioChargeCategoryOptions = (Object.entries(folioChargeCategoryLabels) as Array<[FolioChargeCategory, string]>)
  .map(([value, label]) => ({ value, label }));
