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
  firstName: z.string().trim().min(1, "Misafir adı zorunludur.").max(100, "Misafir adı en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Misafir soyadı zorunludur.").max(100, "Misafir soyadı en fazla 100 karakter olabilir."),
  email: z.email("Geçerli bir e-posta adresi girin.").optional(),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir.").optional(),
  nationalityCode: z.string().length(3, "Uyruk kodu üç karakter olmalıdır.").optional(),
  identityType: z.enum(["national_id", "passport", "other"]).optional(),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
});

export const updatePrimaryGuestSchema = z.object({
  firstName: z.string().trim().min(1, "Misafir adı zorunludur.").max(100, "Misafir adı en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Misafir soyadı zorunludur.").max(100, "Misafir soyadı en fazla 100 karakter olabilir."),
  email: z.union([z.email("Geçerli bir e-posta adresi girin."), z.null()]),
  phone: z.union([z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."), z.null()]),
  identityType: z.enum(["national_id", "passport", "other"]).optional(),
  identityNumber: z.string().trim().min(1, "Yeni kimlik veya pasaport numarasını eksiksiz girin.").max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
});

export const bookingRoomInputSchema = z.object({
  roomId: uuidSchema,
  checkIn: dateSchema,
  checkOut: dateSchema,
  nightlyRateMinor: z.coerce.bigint({ error: "Geçerli bir gecelik fiyat girilmelidir." }).nonnegative("Gecelik fiyat negatif olamaz."),
}).refine((value) => value.checkOut > value.checkIn, {
  message: "Çıkış tarihi giriş tarihinden sonra olmalıdır.",
  path: ["checkOut"],
});

export const createBookingSchema = z.object({
  propertyId: uuidSchema,
  status: z.enum(["tentative", "confirmed"]).default("confirmed"),
  currency: currencySchema.default("TRY"),
  source: z.string().trim().max(50, "Rezervasyon kaynağı en fazla 50 karakter olabilir.").default("direct"),
  notes: z.string().trim().max(2000, "Resepsiyon notu en fazla 2000 karakter olabilir.").optional(),
  rooms: z.array(bookingRoomInputSchema).min(1, "Rezervasyona en az bir oda eklenmelidir."),
  primaryGuest: guestInputSchema,
});

export const updateBookingSchema = z.object({
  version: z.number().int().positive(),
  notes: z.string().trim().max(2000).nullable().optional(),
  rooms: z.array(bookingRoomInputSchema).min(1).optional(),
  primaryGuest: updatePrimaryGuestSchema.optional(),
});

export const bookingActionSchema = z.object({
  version: z.number().int().positive(),
});

export const bookingListQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.", path: ["to"] });

export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
