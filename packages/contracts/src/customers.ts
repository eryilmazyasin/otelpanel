import { z } from "zod";

import { updatePrimaryGuestSchema } from "./bookings.js";
import { uuidSchema } from "./common.js";

export const customerStayStatusSchema = z.enum(["all", "occupied", "upcoming", "past"]);

export const customerListQuerySchema = z.object({
  propertyId: uuidSchema,
  search: z.string().trim().max(100, "Arama metni en fazla 100 karakter olabilir.").default(""),
  status: customerStayStatusSchema.default("all"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
});

export const customerDetailQuerySchema = z.object({ propertyId: uuidSchema });
export const updateCustomerSchema = updatePrimaryGuestSchema;

export type CustomerStayStatus = z.infer<typeof customerStayStatusSchema>;
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
