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

const tgaCodeSchema = z.string().regex(/^\d+$/, "Kod yalnızca rakamlardan oluşmalıdır.");
export const updatePropertyTgaSettingsSchema = z.object({
  facilityId: uuidSchema.nullable().optional(),
  provinceCode: tgaCodeSchema.nullable().optional(),
  districtCode: tgaCodeSchema.nullable().optional(),
  officialRoomCount: z.number().int().nonnegative().nullable().optional(),
  officialBedCount: z.number().int().nonnegative().nullable().optional(),
  isEnabled: z.boolean(),
}).superRefine((value, context) => {
  if (!value.isEnabled) return;
  for (const field of ["facilityId", "provinceCode", "districtCode", "officialRoomCount", "officialBedCount"] as const) {
    if (value[field] === undefined || value[field] === null || (typeof value[field] === "string" && value[field].length === 0)) {
      context.addIssue({ code: "custom", path: [field], message: "TGA etkinleştirildiğinde bu alan zorunludur." });
    }
  }
});
export const propertyTgaSettingsSchema = z.object({
  propertyId: uuidSchema,
  facilityId: uuidSchema.nullable(),
  provinceCode: tgaCodeSchema.nullable(),
  districtCode: tgaCodeSchema.nullable(),
  officialRoomCount: z.number().int().nonnegative().nullable(),
  officialBedCount: z.number().int().nonnegative().nullable(),
  isEnabled: z.boolean(),
});
export const updatePropertyTgaCredentialSchema = z.object({
  apiKey: z.string().trim().min(8, "API anahtarı en az 8 karakter olmalıdır.").max(500, "API anahtarı çok uzun.")
});
export const propertyTgaCredentialStatusSchema = z.object({
  propertyId: uuidSchema,
  environment: z.literal("test"),
  configured: z.boolean(),
  credentialVersion: z.number().int().positive().nullable(),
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
export type UpdatePropertyTgaSettingsInput = z.infer<typeof updatePropertyTgaSettingsSchema>;
export type PropertyTgaSettings = z.infer<typeof propertyTgaSettingsSchema>;
export type UpdatePropertyTgaCredentialInput = z.infer<typeof updatePropertyTgaCredentialSchema>;
export type PropertyTgaCredentialStatus = z.infer<typeof propertyTgaCredentialStatusSchema>;
export type PropertyMember = z.infer<typeof propertyMemberSchema>;
export type CreatePropertyMemberInput = z.infer<typeof createPropertyMemberSchema>;
export type UpdatePropertyMemberInput = z.infer<typeof updatePropertyMemberSchema>;
export type ResetPropertyMemberPasswordInput = z.infer<typeof resetPropertyMemberPasswordSchema>;
