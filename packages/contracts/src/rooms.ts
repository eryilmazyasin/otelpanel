import { z } from "zod";

import { dateSchema, uuidSchema } from "./common.js";

export const housekeepingStatusSchema = z.enum(["clean", "dirty", "in_progress", "inspected", "out_of_service"]);

export const roomListQuerySchema = z.object({ propertyId: uuidSchema });
export const createRoomTypeSchema = z.object({
  propertyId: uuidSchema,
  name: z.string().trim().min(1).max(120),
  capacityAdults: z.number().int().positive().max(20).default(2),
  capacityChildren: z.number().int().nonnegative().max(20).default(0),
});
export const createRoomSchema = z.object({
  propertyId: uuidSchema,
  roomTypeId: uuidSchema,
  name: z.string().trim().min(1).max(80),
  floor: z.string().trim().max(30).optional(),
});
export const availabilityQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "to must be after from", path: ["to"] });

export const updateHousekeepingSchema = z.object({
  status: housekeepingStatusSchema,
  note: z.string().trim().max(500).optional(),
});

export type HousekeepingStatus = z.infer<typeof housekeepingStatusSchema>;
export type CreateRoomTypeInput = z.infer<typeof createRoomTypeSchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
