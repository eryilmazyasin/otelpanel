export type FolioPaymentMethod = "cash" | "credit_card" | "bank_transfer" | "other";
export type FolioChargeCategory = "minibar" | "restaurant" | "other";
export type FolioEntryMode = "charge" | "payment" | "refund";

export type FolioMutationInput =
  | { kind: "charges"; category: FolioChargeCategory }
  | { kind: "payments"; paymentMethod: FolioPaymentMethod }
  | { kind: "refunds"; paymentMethod: FolioPaymentMethod };

export type FolioReversalInput = {
  entryId: string;
  reason: string;
};
