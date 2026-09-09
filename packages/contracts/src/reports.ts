import { z } from "zod";

import { bookingStatusSchema } from "./bookings.js";
import { dateSchema, uuidSchema } from "./common.js";

export const occupancyForecastQuerySchema = z.object({
  propertyId: uuidSchema,
  days: z.coerce.number().int().min(1).max(14).default(7),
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
export type OpenBalanceReportItem = z.infer<typeof openBalanceReportItemSchema>;
export type OpenBalancesReport = z.infer<typeof openBalancesReportSchema>;
