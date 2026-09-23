import { z } from "zod";

import { uuidSchema } from "./common.js";

export const roleSchema = z.enum(["owner", "manager", "reception", "housekeeping"]);

export const loginSchema = z.object({
  username: z.string().trim().min(3, "Kullanıcı adı en az 3 karakter olmalıdır.").max(100, "Kullanıcı adı en fazla 100 karakter olabilir.").transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8, "Mevcut parolanızı girin.").max(128),
  newPassword: z.string().min(8, "Yeni parola en az 8 karakter olmalıdır.").max(128, "Yeni parola en fazla 128 karakter olabilir."),
  newPasswordConfirmation: z.string().min(1, "Yeni parolayı tekrar girin."),
}).refine((value) => value.newPassword === value.newPasswordConfirmation, {
  message: "Yeni parolalar eşleşmiyor.",
  path: ["newPasswordConfirmation"],
}).refine((value) => value.currentPassword !== value.newPassword, {
  message: "Yeni parola mevcut paroladan farklı olmalıdır.",
  path: ["newPassword"],
});

export const sessionContextSchema = z.object({
  user: z.object({ id: uuidSchema, name: z.string(), username: z.string() }),
  tenant: z.object({ id: uuidSchema, name: z.string() }),
  property: z.object({
    id: uuidSchema,
    name: z.string(),
    timezone: z.string(),
    businessDayCutoff: z.string(),
    currency: z.string(),
  }),
  role: roleSchema,
  mustChangePassword: z.boolean(),
  accessToken: z.string(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type Role = z.infer<typeof roleSchema>;
export type SessionContext = z.infer<typeof sessionContextSchema>;
