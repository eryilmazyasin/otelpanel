import { z } from "zod";

import { uuidSchema } from "./common.js";

export const roleSchema = z.enum(["owner", "manager", "reception", "housekeeping"]);

export const loginSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
});

export const sessionContextSchema = z.object({
  user: z.object({ id: uuidSchema, name: z.string(), email: z.email() }),
  tenant: z.object({ id: uuidSchema, name: z.string() }),
  property: z.object({
    id: uuidSchema,
    name: z.string(),
    timezone: z.string(),
    businessDayCutoff: z.string(),
    currency: z.string(),
  }),
  role: roleSchema,
  accessToken: z.string(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type Role = z.infer<typeof roleSchema>;
export type SessionContext = z.infer<typeof sessionContextSchema>;
