import { z } from "zod";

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

export type OccupancyForecast = z.infer<typeof occupancyForecastSchema>;
export type OccupancyForecastDay = z.infer<typeof occupancyForecastDaySchema>;
