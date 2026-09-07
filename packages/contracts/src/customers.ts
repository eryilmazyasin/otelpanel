import { z } from "zod";

import { guestInputSchema, updatePrimaryGuestSchema } from "./bookings.js";
import { uuidSchema } from "./common.js";

export const customerStayStatusSchema = z.enum(["all", "occupied", "upcoming", "past", "new", "archived"]);

export const customerListQuerySchema = z.object({
  propertyId: uuidSchema,
  search: z.string().trim().max(100, "Arama metni en fazla 100 karakter olabilir.").default(""),
  status: customerStayStatusSchema.default("all"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
});

export const customerDetailQuerySchema = z.object({ propertyId: uuidSchema });
export const customerSuggestionQuerySchema = z.object({
  propertyId: uuidSchema,
  q: z.string().trim().min(2, "Misafir aramak için en az 2 karakter girin.").max(100),
  limit: z.coerce.number().int().min(1).max(10).default(8),
});
export const createCustomerSchema = guestInputSchema.extend({ propertyId: uuidSchema }).refine(
  (value) => Boolean(value.phone || value.email || value.identityNumber),
  { message: "Telefon, e-posta veya kimlik bilgilerinden en az biri girilmelidir.", path: ["phone"] },
);
export const updateCustomerSchema = updatePrimaryGuestSchema.extend({ version: z.number().int().positive() });
export const customerActionSchema = z.object({ version: z.number().int().positive() });

export type CustomerStayStatus = z.infer<typeof customerStayStatusSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
