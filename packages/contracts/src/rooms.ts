import { z } from "zod";

import { dateSchema, minorAmountSchema, uuidSchema } from "./common.js";

export const housekeepingStatusSchema = z.enum(["clean", "dirty", "in_progress", "inspected", "out_of_service"]);
export const housekeepingCleaningStatusSchema = z.enum(["clean", "dirty", "in_progress", "inspected"]);

export const roomListQuerySchema = z.object({ propertyId: uuidSchema });
export const seasonalRateListQuerySchema = roomListQuerySchema.extend({ roomTypeId: uuidSchema.optional() });
export const seasonalRateIdSchema = z.object({ id: uuidSchema });
const seasonalRateFields = {
  propertyId: uuidSchema,
  roomTypeId: uuidSchema,
  name: z.string().trim().min(1, "Sezon adı zorunludur.").max(120),
  startsOn: dateSchema,
  endsOn: dateSchema,
  weekdayNightlyRateMinor: minorAmountSchema,
  weekendNightlyRateMinor: minorAmountSchema,
};
export const seasonalRateInputSchema = z.object(seasonalRateFields).refine((value) => value.endsOn > value.startsOn, {
  message: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.",
  path: ["endsOn"],
});
export const seasonalRateUpdateSchema = z.object(seasonalRateFields).omit({ propertyId: true, roomTypeId: true }).partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "En az bir alan değiştirilmelidir." },
).superRefine((value, context) => {
  if (value.startsOn && value.endsOn && value.endsOn <= value.startsOn) {
    context.addIssue({ code: "custom", message: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.", path: ["endsOn"] });
  }
});
export const seasonalRateSchema = z.object({
  id: uuidSchema,
  roomTypeId: uuidSchema,
  roomTypeName: z.string(),
  name: z.string(),
  startsOn: dateSchema,
  endsOn: dateSchema,
  weekdayNightlyRateMinor: z.string().regex(/^\d+$/),
  weekendNightlyRateMinor: z.string().regex(/^\d+$/),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const seasonalRateQuoteQuerySchema = z.object({
  propertyId: uuidSchema,
  roomId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "to must be after from", path: ["to"] });
export const seasonalRateQuoteSchema = z.object({
  roomId: uuidSchema,
  roomTypeId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
  nightlyRateMinor: z.string().regex(/^\d+$/),
  rateSource: z.enum(["seasonal_rate", "room_type_default"]),
  seasonalRateIds: z.array(uuidSchema),
});
export const sameDayTurnoverQuerySchema = roomListQuerySchema;
export const inventoryRoomListQuerySchema = roomListQuerySchema.extend({
  includeInactive: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
});
export const createRoomTypeSchema = z.object({
  propertyId: uuidSchema,
  name: z.string().trim().min(1).max(120),
  capacityAdults: z.number().int().positive().max(20).default(2),
  capacityChildren: z.number().int().nonnegative().max(20).default(0),
  defaultNightlyRateMinor: minorAmountSchema.default(0n),
});
export const updateRoomTypeSchema = createRoomTypeSchema.omit({ propertyId: true }).partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "En az bir alan değiştirilmelidir." },
);
export const createRoomSchema = z.object({
  propertyId: uuidSchema,
  roomTypeId: uuidSchema,
  name: z.string().trim().min(1).max(80),
  floor: z.string().trim().max(30).optional(),
});
export const updateRoomSchema = z.object({
  roomTypeId: uuidSchema.optional(),
  name: z.string().trim().min(1).max(80).optional(),
  floor: z.union([z.string().trim().max(30), z.null()]).optional(),
  isActive: z.boolean().optional(),
}).refine(
  (value) => Object.keys(value).length > 0,
  { message: "En az bir alan değiştirilmelidir." },
);
export const availabilityQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "to must be after from", path: ["to"] });

export const roomOutOfServiceListQuerySchema = roomListQuerySchema;
export const createRoomOutOfServiceSchema = z.object({
  startsOn: dateSchema,
  endsOn: dateSchema,
  reason: z.string().trim().min(1, "Satış dışı bırakma nedeni zorunludur.").max(250, "Neden en fazla 250 karakter olabilir."),
}).refine((value) => value.endsOn > value.startsOn, {
  message: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.",
  path: ["endsOn"],
});

export const roomOutOfServiceSchema = z.object({
  id: uuidSchema,
  roomId: uuidSchema,
  roomName: z.string(),
  startsOn: dateSchema,
  endsOn: dateSchema,
  reason: z.string(),
  cancelledAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const roomHousekeepingHistoryEntrySchema = z.object({
  id: uuidSchema,
  fromStatus: housekeepingStatusSchema.nullable(),
  toStatus: housekeepingStatusSchema,
  note: z.string().nullable(),
  actorName: z.string(),
  createdAt: z.iso.datetime(),
});

export const sameDayTurnoverRoomSchema = z.object({
  roomId: uuidSchema,
  roomName: z.string(),
  housekeepingStatus: housekeepingStatusSchema.nullable(),
  departureBookingId: uuidSchema,
  departureConfirmationCode: z.string(),
  arrivalBookingId: uuidSchema,
  arrivalConfirmationCode: z.string(),
});

export const sameDayTurnoverSummarySchema = z.object({
  businessDate: dateSchema,
  rooms: z.array(sameDayTurnoverRoomSchema),
});

export const updateHousekeepingSchema = z.object({
  status: housekeepingCleaningStatusSchema,
  note: z.string().trim().max(500).nullable().optional(),
});

export type HousekeepingStatus = z.infer<typeof housekeepingStatusSchema>;
export type HousekeepingCleaningStatus = z.infer<typeof housekeepingCleaningStatusSchema>;
export type CreateRoomTypeInput = z.infer<typeof createRoomTypeSchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type UpdateRoomTypeInput = z.infer<typeof updateRoomTypeSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
export type CreateRoomOutOfServiceInput = z.infer<typeof createRoomOutOfServiceSchema>;
export type RoomOutOfService = z.infer<typeof roomOutOfServiceSchema>;
export type RoomHousekeepingHistoryEntry = z.infer<typeof roomHousekeepingHistoryEntrySchema>;
export type SameDayTurnoverRoom = z.infer<typeof sameDayTurnoverRoomSchema>;
export type SameDayTurnoverSummary = z.infer<typeof sameDayTurnoverSummarySchema>;
export type SeasonalRate = z.infer<typeof seasonalRateSchema>;
export type SeasonalRateInput = z.infer<typeof seasonalRateInputSchema>;
export type SeasonalRateQuote = z.infer<typeof seasonalRateQuoteSchema>;
