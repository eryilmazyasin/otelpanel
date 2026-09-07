import { z } from "zod";

export const folioEntryTypeSchema = z.enum(["room_charge", "extra", "discount", "payment", "refund", "reversal"]);

const folioMutationBaseSchema = z.object({
  amountMinor: z.coerce.bigint().positive(),
  description: z.string().trim().min(1).max(250),
});

export const addChargeSchema = folioMutationBaseSchema.extend({
  category: z.enum(["room", "minibar", "restaurant", "other"]),
});

export const addPaymentSchema = folioMutationBaseSchema.extend({
  method: z.enum(["cash", "credit_card", "bank_transfer", "other"]),
  reference: z.string().trim().max(100).optional(),
});

export const addRefundSchema = folioMutationBaseSchema.extend({
  method: z.enum(["cash", "credit_card", "bank_transfer", "other"]),
  reference: z.string().trim().max(100).optional(),
});

export const reverseFolioEntrySchema = z.object({
  reason: z.string().trim().min(3, "İptal nedeni en az 3 karakter olmalıdır.").max(200, "İptal nedeni en fazla 200 karakter olabilir."),
});

export type AddChargeInput = z.infer<typeof addChargeSchema>;
export type AddPaymentInput = z.infer<typeof addPaymentSchema>;
export type AddRefundInput = z.infer<typeof addRefundSchema>;
export type ReverseFolioEntryInput = z.infer<typeof reverseFolioEntrySchema>;
