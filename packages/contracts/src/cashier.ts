import { z } from "zod";

import { currencySchema, dateSchema, uuidSchema } from "./common.js";

export const paymentMethodSchema = z.enum(["cash", "credit_card", "bank_transfer", "other"]);

export const dailyCashSummaryQuerySchema = z.object({
  propertyId: uuidSchema,
  date: dateSchema,
});

export const dailyCashMethodSummarySchema = z.object({
  method: paymentMethodSchema,
  paymentsMinor: z.string().regex(/^\d+$/),
  refundsMinor: z.string().regex(/^\d+$/),
  netMinor: z.string().regex(/^-?\d+$/),
});

export const dailyCashSummarySchema = z.object({
  businessDate: dateSchema,
  businessDayCutoff: z.string(),
  timezone: z.string(),
  currency: currencySchema,
  totalPaymentsMinor: z.string().regex(/^\d+$/),
  totalRefundsMinor: z.string().regex(/^\d+$/),
  netCollectedMinor: z.string().regex(/^-?\d+$/),
  methods: z.array(dailyCashMethodSummarySchema),
});

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type DailyCashMethodSummary = z.infer<typeof dailyCashMethodSummarySchema>;
export type DailyCashSummary = z.infer<typeof dailyCashSummarySchema>;
