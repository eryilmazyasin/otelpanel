import type { FolioPaymentMethod } from "./FolioPanel.types.js";

export const folioPaymentMethodLabels = {
  cash: "Nakit",
  credit_card: "Kredi / banka kartı",
  bank_transfer: "Banka havalesi",
  other: "Diğer",
} satisfies Record<FolioPaymentMethod, string>;

export const folioPaymentMethodOptions = (Object.entries(folioPaymentMethodLabels) as Array<[FolioPaymentMethod, string]>)
  .map(([value, label]) => ({ value, label }));
