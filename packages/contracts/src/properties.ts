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

export type UpdatePropertyOperationsInput = z.infer<typeof updatePropertyOperationsSchema>;
export type PropertyOperationsSettings = z.infer<typeof propertyOperationsSettingsSchema>;
export type PropertyMember = z.infer<typeof propertyMemberSchema>;
