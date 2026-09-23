import { z } from "zod";

export const uuidSchema = z.uuid({ error: "Geçerli bir kayıt kimliği gönderilmelidir." });
export const dateSchema = z.iso.date({ error: "Geçerli bir tarih girilmelidir." });
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, "Para birimi üç harfli ISO kodu olmalıdır.");
export const minorAmountSchema = z.coerce.bigint({ error: "Geçerli bir tutar girilmelidir." }).nonnegative("Tutar negatif olamaz.");

export const apiErrorCodeSchema = z.enum([
  "AUTHENTICATION_REQUIRED",
  "PASSWORD_CHANGE_REQUIRED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "CONFLICT",
  "VERSION_CONFLICT",
  "IDEMPOTENCY_CONFLICT",
  "CUSTOMER_ALREADY_EXISTS",
  "CUSTOMER_ARCHIVED",
  "CUSTOMER_HAS_ACTIVE_BOOKING",
  "CUSTOMER_NOT_FOUND",
  "INTERNAL_ERROR",
]);

export const apiErrorSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
    requestId: z.string(),
    details: z.unknown().optional(),
  }),
});

export const successSchema = <T extends z.ZodType>(data: T) =>
  z.object({ data, meta: z.object({ requestId: z.string() }) });

export type ApiError = z.infer<typeof apiErrorSchema>;
