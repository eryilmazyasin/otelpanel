import { z } from "zod";

export const uuidSchema = z.uuid();
export const dateSchema = z.iso.date();
export const currencySchema = z.string().regex(/^[A-Z]{3}$/);
export const minorAmountSchema = z.coerce.bigint().nonnegative();

export const apiErrorCodeSchema = z.enum([
  "AUTHENTICATION_REQUIRED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "CONFLICT",
  "VERSION_CONFLICT",
  "IDEMPOTENCY_CONFLICT",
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
