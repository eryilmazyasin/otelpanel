import { z } from "zod";

import { roleSchema } from "./auth.js";
import { uuidSchema } from "./common.js";

export const businessDayCutoffInputSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Geçerli bir kapanış saati seçin.",
);

export const updatePropertyOperationsSchema = z.object({
  businessDayCutoff: businessDayCutoffInputSchema,
});

export const propertyOperationsSettingsSchema = z.object({
  propertyId: uuidSchema,
  businessDayCutoff: z.string(),
});

export const propertyMemberSchema = z.object({
  userId: uuidSchema,
  name: z.string(),
  username: z.string(),
  role: roleSchema,
  isActive: z.boolean(),
});

export const createPropertyMemberSchema = z.object({
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır.").max(200, "Ad en fazla 200 karakter olabilir."),
  username: z.string().trim().min(3, "Kullanıcı adı en az 3 karakter olmalıdır.").max(100, "Kullanıcı adı en fazla 100 karakter olabilir.")
    .regex(/^[a-zA-Z0-9._@-]+$/, "Kullanıcı adı yalnızca harf, rakam, nokta, tire, alt çizgi veya @ içerebilir.")
    .transform((value) => value.toLowerCase()),
  role: z.enum(["manager", "reception", "housekeeping"], { error: "Geçerli bir kullanıcı rolü seçin." }),
  password: z.string().min(8, "Parola en az 8 karakter olmalıdır.").max(128, "Parola en fazla 128 karakter olabilir."),
});

export const updatePropertyMemberSchema = z.object({
  role: z.enum(["manager", "reception", "housekeeping"], { error: "Geçerli bir kullanıcı rolü seçin." }).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "En az bir alan değiştirilmelidir." });

export const resetPropertyMemberPasswordSchema = z.object({
  newPassword: z.string().min(8, "Yeni parola en az 8 karakter olmalıdır.").max(128, "Yeni parola en fazla 128 karakter olabilir."),
  newPasswordConfirmation: z.string().min(1, "Yeni parolayı tekrar girin."),
}).refine((value) => value.newPassword === value.newPasswordConfirmation, {
  message: "Yeni parolalar eşleşmiyor.",
  path: ["newPasswordConfirmation"],
});

export type UpdatePropertyOperationsInput = z.infer<typeof updatePropertyOperationsSchema>;
export type PropertyOperationsSettings = z.infer<typeof propertyOperationsSettingsSchema>;
export type PropertyMember = z.infer<typeof propertyMemberSchema>;
export type CreatePropertyMemberInput = z.infer<typeof createPropertyMemberSchema>;
export type UpdatePropertyMemberInput = z.infer<typeof updatePropertyMemberSchema>;
export type ResetPropertyMemberPasswordInput = z.infer<typeof resetPropertyMemberPasswordSchema>;
