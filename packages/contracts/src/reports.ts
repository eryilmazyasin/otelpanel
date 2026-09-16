import { z } from "zod";

import { bookingSourceSchema, bookingStatusSchema } from "./bookings.js";
import { dateSchema, uuidSchema } from "./common.js";

export const occupancyForecastQuerySchema = z.object({
  propertyId: uuidSchema,
  days: z.coerce.number().int().min(1).max(30).default(7),
});

export const occupancyForecastDaySchema = z.object({
  date: dateSchema,
  sellableRooms: z.number().int().nonnegative(),
  reservedRooms: z.number().int().nonnegative(),
  availableRooms: z.number().int().nonnegative(),
  outOfServiceRooms: z.number().int().nonnegative(),
  occupancyRate: z.number().min(0).max(100),
});

export const occupancyForecastSchema = z.object({
  businessDate: dateSchema,
  days: z.array(occupancyForecastDaySchema),
});

export const sourcePerformanceQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.from <= value.to, {
  message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
  path: ["to"],
}).refine((value) => {
  const from = new Date(`${value.from}T12:00:00.000Z`).getTime();
  const to = new Date(`${value.to}T12:00:00.000Z`).getTime();
  return (to - from) / 86_400_000 <= 366;
}, {
  message: "Tarih aralığı en fazla 367 gün olabilir.",
  path: ["to"],
});

const sourcePerformanceTotalsSchema = z.object({
  bookingCount: z.number().int().nonnegative(),
  roomNightCount: z.number().int().nonnegative(),
  cancelledCount: z.number().int().nonnegative(),
  noShowCount: z.number().int().nonnegative(),
  lossRate: z.number().min(0).max(100),
});

export const sourcePerformanceItemSchema = sourcePerformanceTotalsSchema.extend({
  source: bookingSourceSchema,
});

export const sourcePerformanceReportSchema = z.object({
  from: dateSchema,
  to: dateSchema,
  totals: sourcePerformanceTotalsSchema,
  sources: z.array(sourcePerformanceItemSchema),
});

export const openBalanceReportItemSchema = z.object({
  folioId: uuidSchema,
  bookingId: uuidSchema,
  confirmationCode: z.string(),
  bookingStatus: bookingStatusSchema,
  primaryGuestName: z.string().nullable(),
  roomNames: z.array(z.string()),
  checkIn: dateSchema,
  checkOut: dateSchema,
  balanceMinor: z.string().regex(/^-?\d+$/),
});

export const openBalancesReportSchema = z.object({
  currency: z.string().length(3),
  receivableCount: z.number().int().nonnegative(),
  creditCount: z.number().int().nonnegative(),
  totalReceivableMinor: z.string().regex(/^\d+$/),
  totalCreditMinor: z.string().regex(/^\d+$/),
  items: z.array(openBalanceReportItemSchema),
});

export type OccupancyForecast = z.infer<typeof occupancyForecastSchema>;
export type OccupancyForecastDay = z.infer<typeof occupancyForecastDaySchema>;
export type SourcePerformanceItem = z.infer<typeof sourcePerformanceItemSchema>;
export type SourcePerformanceReport = z.infer<typeof sourcePerformanceReportSchema>;
export type OpenBalanceReportItem = z.infer<typeof openBalanceReportItemSchema>;
export type OpenBalancesReport = z.infer<typeof openBalancesReportSchema>;
