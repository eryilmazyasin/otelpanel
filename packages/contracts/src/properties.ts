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
  email: z.email(),
  role: roleSchema,
  isActive: z.boolean(),
});

export const createPropertyMemberSchema = z.object({
  name: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır.").max(200, "Ad en fazla 200 karakter olabilir."),
  email: z.email("Geçerli bir e-posta adresi girin.").transform((value) => value.toLowerCase()),
  role: z.enum(["manager", "reception", "housekeeping"], { error: "Geçerli bir kullanıcı rolü seçin." }),
  password: z.string().min(8, "Parola en az 8 karakter olmalıdır.").max(128, "Parola en fazla 128 karakter olabilir."),
});

export const updatePropertyMemberSchema = z.object({
  role: z.enum(["manager", "reception", "housekeeping"], { error: "Geçerli bir kullanıcı rolü seçin." }).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: "En az bir alan değiştirilmelidir." });

export type UpdatePropertyOperationsInput = z.infer<typeof updatePropertyOperationsSchema>;
export type PropertyOperationsSettings = z.infer<typeof propertyOperationsSettingsSchema>;
export type PropertyMember = z.infer<typeof propertyMemberSchema>;
export type CreatePropertyMemberInput = z.infer<typeof createPropertyMemberSchema>;
export type UpdatePropertyMemberInput = z.infer<typeof updatePropertyMemberSchema>;
