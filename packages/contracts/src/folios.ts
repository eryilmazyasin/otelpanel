import { z } from "zod";

import { bookingStatusSchema } from "./bookings.js";
import { paymentMethodSchema } from "./cashier.js";
import { currencySchema } from "./common.js";

export const folioEntryTypeSchema = z.enum(["room_charge", "extra", "discount", "payment", "refund", "reversal"]);
export const folioChargeCategorySchema = z.enum(["room", "minibar", "restaurant", "other"]);

const folioMutationBaseSchema = z.object({
  amountMinor: z.coerce.bigint().positive(),
  description: z.string().trim().min(1).max(250),
});

export const addChargeSchema = folioMutationBaseSchema.extend({
  category: folioChargeCategorySchema,
});

export const addPaymentSchema = folioMutationBaseSchema.extend({
  method: paymentMethodSchema,
  reference: z.string().trim().max(100).optional(),
});

export const addRefundSchema = folioMutationBaseSchema.extend({
  method: paymentMethodSchema,
  reference: z.string().trim().max(100).optional(),
});

export const reverseFolioEntrySchema = z.object({
  reason: z.string().trim().min(3, "İptal nedeni en az 3 karakter olmalıdır.").max(200, "İptal nedeni en fazla 200 karakter olabilir."),
});

export const folioStatementSchema = z.object({
  folioId: z.uuid(),
  bookingId: z.uuid(),
  confirmationCode: z.string(),
  bookingStatus: bookingStatusSchema,
  propertyName: z.string(),
  timezone: z.string(),
  currency: currencySchema,
  primaryGuestName: z.string().nullable(),
  rooms: z.array(z.object({
    id: z.uuid(),
    name: z.string(),
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
  })),
  entries: z.array(z.object({
    id: z.uuid(),
    type: folioEntryTypeSchema,
    amountMinor: z.string().regex(/^\d+$/),
    description: z.string(),
    category: folioChargeCategorySchema.nullable(),
    paymentMethod: paymentMethodSchema.nullable(),
    reversesEntryId: z.uuid().nullable(),
    isReversed: z.boolean(),
    createdByName: z.string(),
    createdAt: z.iso.datetime(),
  })),
  totalChargesMinor: z.string().regex(/^\d+$/),
  totalAdjustmentsMinor: z.string().regex(/^\d+$/),
  totalPaymentsMinor: z.string().regex(/^\d+$/),
  totalRefundsMinor: z.string().regex(/^\d+$/),
  balanceMinor: z.string().regex(/^-?\d+$/),
  isClosed: z.boolean(),
  generatedAt: z.iso.datetime(),
});

export type AddChargeInput = z.infer<typeof addChargeSchema>;
export type AddPaymentInput = z.infer<typeof addPaymentSchema>;
export type AddRefundInput = z.infer<typeof addRefundSchema>;
export type ReverseFolioEntryInput = z.infer<typeof reverseFolioEntrySchema>;
export type FolioStatement = z.infer<typeof folioStatementSchema>;
