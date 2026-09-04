import { z } from "zod";

import { currencySchema, dateSchema, uuidSchema } from "./common.js";

export const bookingStatusSchema = z.enum([
  "tentative",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
]);

export const guestInputSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.email().optional(),
  phone: z.string().trim().max(30).optional(),
  nationalityCode: z.string().length(3).optional(),
  identityType: z.enum(["national_id", "passport", "other"]).optional(),
  identityNumber: z.string().trim().max(64).optional(),
});

export const bookingRoomInputSchema = z.object({
  roomId: uuidSchema,
  checkIn: dateSchema,
  checkOut: dateSchema,
  nightlyRateMinor: z.coerce.bigint().nonnegative(),
}).refine((value) => value.checkOut > value.checkIn, {
  message: "Check-out must be after check-in",
  path: ["checkOut"],
});

export const createBookingSchema = z.object({
  propertyId: uuidSchema,
  status: z.enum(["tentative", "confirmed"]).default("confirmed"),
  currency: currencySchema.default("TRY"),
  source: z.string().trim().max(50).default("direct"),
  notes: z.string().trim().max(2000).optional(),
  rooms: z.array(bookingRoomInputSchema).min(1),
  primaryGuest: guestInputSchema,
});

export const updateBookingSchema = z.object({
  version: z.number().int().positive(),
  notes: z.string().trim().max(2000).nullable().optional(),
  rooms: z.array(bookingRoomInputSchema).min(1).optional(),
});

export const bookingActionSchema = z.object({
  version: z.number().int().positive(),
});

export const bookingListQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "to must be after from", path: ["to"] });

export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
