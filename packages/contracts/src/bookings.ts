import { z } from "zod";

import { currencySchema, dateSchema, uuidSchema } from "./common.js";

export const bookingStatusSchema = z.enum([
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
]);

export const bookingSourceSchema = z.enum([
  "direct",
  "phone",
  "walk_in",
  "booking_com",
  "expedia",
  "airbnb",
  "agency",
  "other",
]);

export const cancellationReasonSchema = z.enum([
  "guest_request",
  "duplicate",
  "payment_failed",
  "date_change",
  "other",
]);

export const guestInputSchema = z.object({
  customerId: uuidSchema.optional(),
  roomId: uuidSchema,
  occupancyType: z.enum(["adult", "child"]).default("adult"),
  firstName: z.string().trim().min(1, "Misafir adı zorunludur.").max(100, "Misafir adı en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Misafir soyadı zorunludur.").max(100, "Misafir soyadı en fazla 100 karakter olabilir."),
  email: z.email("Geçerli bir e-posta adresi girin.").optional(),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir.").optional(),
  nationalityCode: z.string().length(3, "Uyruk kodu üç karakter olmalıdır.").optional(),
  identityType: z.enum(["national_id", "passport", "other"]).optional(),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
});

export const updatePrimaryGuestSchema = z.object({
  firstName: z.string().trim().min(1, "Misafir adı zorunludur.").max(100, "Misafir adı en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Misafir soyadı zorunludur.").max(100, "Misafir soyadı en fazla 100 karakter olabilir."),
  email: z.union([z.email("Geçerli bir e-posta adresi girin."), z.null()]),
  phone: z.union([z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."), z.null()]),
  identityType: z.enum(["national_id", "passport", "other"]).optional(),
  identityNumber: z.string().trim().min(1, "Yeni kimlik veya pasaport numarasını eksiksiz girin.").max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
});

export const updateBookingGuestSchema = updatePrimaryGuestSchema.extend({ id: uuidSchema });

export const bookingRoomInputSchema = z.object({
  roomId: uuidSchema,
  checkIn: dateSchema,
  checkOut: dateSchema,
  nightlyRateMinor: z.coerce.bigint({ error: "Geçerli bir gecelik fiyat girilmelidir." }).nonnegative("Gecelik fiyat negatif olamaz."),
}).refine((value) => value.checkOut > value.checkIn, {
  message: "Çıkış tarihi giriş tarihinden sonra olmalıdır.",
  path: ["checkOut"],
});

export const createBookingSchema = z.object({
  propertyId: uuidSchema,
  currency: currencySchema.default("TRY"),
  source: bookingSourceSchema.default("direct"),
  notes: z.string().trim().max(2000, "Resepsiyon notu en fazla 2000 karakter olabilir.").optional(),
  isImportantNote: z.boolean().default(false),
  rooms: z.array(bookingRoomInputSchema).min(1, "Rezervasyona en az bir oda eklenmelidir."),
  primaryGuest: guestInputSchema,
  additionalGuests: z.array(guestInputSchema).max(30, "Bir rezervasyona en fazla 30 ek konaklayan girilebilir.").default([]),
}).superRefine((value, context) => {
  const selectedRooms = new Set(value.rooms.map((room) => room.roomId));
  const guests = [value.primaryGuest, ...value.additionalGuests];
  guests.forEach((guest, index) => {
    if (!selectedRooms.has(guest.roomId)) {
      context.addIssue({
        code: "custom",
        message: "Konaklayan yalnızca rezervasyona eklenmiş bir odaya atanabilir.",
        path: index === 0 ? ["primaryGuest", "roomId"] : ["additionalGuests", index - 1, "roomId"],
      });
    }
  });
  if (value.primaryGuest.occupancyType !== "adult") {
    context.addIssue({ code: "custom", message: "Ana misafir yetişkin olmalıdır.", path: ["primaryGuest", "occupancyType"] });
  }
  if (value.isImportantNote && !value.notes) {
    context.addIssue({ code: "custom", message: "Önemli olarak işaretlemek için resepsiyon notu girilmelidir.", path: ["notes"] });
  }
});

export const updateBookingSchema = z.object({
  version: z.number().int().positive(),
  notes: z.string().trim().max(2000).nullable().optional(),
  isImportantNote: z.boolean().optional(),
  rooms: z.array(bookingRoomInputSchema).min(1).optional(),
  primaryGuest: updatePrimaryGuestSchema.optional(),
  guests: z.array(updateBookingGuestSchema).max(30).optional(),
});

export const bookingActionSchema = z.object({
  version: z.number().int().positive(),
});

export const folioDispositionSchema = z.enum([
  "reverse_room_charges",
  "keep_room_charges",
]);
export type FolioDisposition = z.infer<typeof folioDispositionSchema>;

export const noShowBookingActionSchema = bookingActionSchema.extend({
  folioDisposition: folioDispositionSchema,
});

export const extendBookingStaySchema = bookingActionSchema.extend({
  rooms: z.array(z.object({
    bookingRoomId: uuidSchema,
    checkOut: dateSchema,
    nightlyRateMinor: z.coerce.bigint({ error: "Geçerli bir ek gecelik fiyat girilmelidir." }).nonnegative("Ek gecelik fiyat negatif olamaz.").optional(),
    confirmZeroRate: z.boolean().optional(),
  })).min(1, "Uzatılacak en az bir oda seçilmelidir."),
}).superRefine((value, context) => {
  const seenRoomIds = new Set<string>();
  value.rooms.forEach((room, index) => {
    if (seenRoomIds.has(room.bookingRoomId)) {
      context.addIssue({
        code: "custom",
        message: "Aynı oda birden fazla kez uzatılamaz.",
        path: ["rooms", index, "bookingRoomId"],
      });
    }
    seenRoomIds.add(room.bookingRoomId);
  });
});

export const stayShorteningFolioAdjustmentSchema = z.enum([
  "remove_unused_nights",
  "keep_charges",
]);

export const shortenBookingStaySchema = bookingActionSchema.extend({
  rooms: z.array(z.object({
    bookingRoomId: uuidSchema,
    checkOut: dateSchema,
  })).min(1, "Kısaltılacak en az bir oda seçilmelidir."),
  folioAdjustment: stayShorteningFolioAdjustmentSchema,
}).superRefine((value, context) => {
  const seenRoomIds = new Set<string>();
  value.rooms.forEach((room, index) => {
    if (seenRoomIds.has(room.bookingRoomId)) {
      context.addIssue({
        code: "custom",
        message: "Aynı oda birden fazla kez kısaltılamaz.",
        path: ["rooms", index, "bookingRoomId"],
      });
    }
    seenRoomIds.add(room.bookingRoomId);
  });
});

export const roomMoveReasonSchema = z.enum([
  "guest_request",
  "maintenance",
  "room_issue",
  "operational",
  "complimentary_upgrade",
  "other",
]);

export const moveBookingRoomSchema = bookingActionSchema.extend({
  bookingRoomId: uuidSchema,
  targetRoomId: uuidSchema,
  reason: roomMoveReasonSchema,
  note: z.string().trim().max(500, "Oda değişikliği açıklaması en fazla 500 karakter olabilir.").optional(),
});

export const cancelBookingActionSchema = bookingActionSchema.extend({
  cancellationReason: cancellationReasonSchema,
  cancellationNote: z.string().trim().max(500, "İptal açıklaması en fazla 500 karakter olabilir.").optional(),
  folioDisposition: folioDispositionSchema,
});

export const bookingListQuerySchema = z.object({
  propertyId: uuidSchema,
  from: dateSchema,
  to: dateSchema,
}).refine((value) => value.to > value.from, { message: "Bitiş tarihi başlangıç tarihinden sonra olmalıdır.", path: ["to"] });

export const reservationListStatusSchema = z.enum([
  "all",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
]);

export const reservationListSourceSchema = z.enum([
  "all",
  "direct",
  "phone",
  "walk_in",
  "booking_com",
  "expedia",
  "airbnb",
  "agency",
  "other",
]);

export const reservationListSortSchema = z.enum([
  "created_desc",
  "created_asc",
  "check_in_asc",
  "check_in_desc",
  "check_out_asc",
  "check_out_desc",
]);

export const reservationListQuerySchema = z.object({
  propertyId: uuidSchema,
  search: z.string().trim().max(100, "Arama metni en fazla 100 karakter olabilir.").default(""),
  status: reservationListStatusSchema.default("all"),
  source: reservationListSourceSchema.default("all"),
  sort: reservationListSortSchema.default("created_desc"),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  arrivalFrom: dateSchema.optional(),
  arrivalTo: dateSchema.optional(),
  departureFrom: dateSchema.optional(),
  departureTo: dateSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().nonnegative().default(0),
}).refine((value) => !value.from || !value.to || value.to >= value.from, {
  message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
  path: ["to"],
}).refine((value) => !value.arrivalFrom || !value.arrivalTo || value.arrivalTo >= value.arrivalFrom, {
  message: "Geliş aralığı bitiş tarihi başlangıç tarihinden önce olamaz.",
  path: ["arrivalTo"],
}).refine((value) => !value.departureFrom || !value.departureTo || value.departureTo >= value.departureFrom, {
  message: "Çıkış aralığı bitiş tarihi başlangıç tarihinden önce olamaz.",
  path: ["departureTo"],
});

export const reservationListItemSchema = z.object({
  id: uuidSchema,
  confirmationCode: z.string(),
  status: bookingStatusSchema,
  currency: currencySchema,
  source: bookingSourceSchema,
  primaryGuestName: z.string().nullable(),
  primaryGuestPhone: z.string().nullable(),
  primaryGuestEmail: z.string().nullable(),
  notes: z.string().nullable(),
  isImportantNote: z.boolean(),
  roomNames: z.array(z.string()),
  guestCount: z.number().int().nonnegative(),
  folioBalanceMinor: z.string().regex(/^-?\d+$/).nullable(),
  checkIn: dateSchema,
  checkOut: dateSchema,
});

export const reservationListResponseSchema = z.object({
  items: z.array(reservationListItemSchema),
  total: z.number().int().nonnegative(),
  counts: z.object({
    all: z.number().int().nonnegative(),
    confirmed: z.number().int().nonnegative(),
    checked_in: z.number().int().nonnegative(),
    checked_out: z.number().int().nonnegative(),
    cancelled: z.number().int().nonnegative(),
    no_show: z.number().int().nonnegative(),
  }),
});

export const upcomingBookingSummaryQuerySchema = z.object({
  propertyId: uuidSchema,
});

export const upcomingBookingSummaryDaySchema = z.object({
  date: dateSchema,
  bookingCount: z.number().int().nonnegative(),
  departureRoomCount: z.number().int().nonnegative(),
  departureBookingCount: z.number().int().nonnegative(),
});

export const upcomingBookingSummarySchema = z.object({
  businessDate: dateSchema,
  days: z.array(upcomingBookingSummaryDaySchema).length(7),
  sevenDayDepartureBookingCount: z.number().int().nonnegative(),
});

export const bookingOperationsQuerySchema = z.object({
  propertyId: uuidSchema,
});

export const bookingHistoryActions = [
  "booking.created",
  "booking.updated",
  "booking.checked_in",
  "booking.checked_out",
  "booking.cancelled",
  "booking.no_show",
  "booking.stay_extended",
  "booking.stay_shortened",
  "booking.room_moved",
  "folio.extra_added",
  "folio.payment_added",
  "folio.refund_added",
  "folio.entry_reversed",
] as const;

export const bookingHistoryActionSchema = z.enum(bookingHistoryActions);

export const bookingHistoryEntrySchema = z.object({
  id: uuidSchema,
  action: bookingHistoryActionSchema,
  actorName: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.iso.datetime(),
});

export const bookingOperationSchema = z.object({
  bookingId: uuidSchema,
  version: z.number().int().positive(),
  confirmationCode: z.string(),
  status: z.enum(["confirmed", "checked_in"]),
  kind: z.enum(["arrival_today", "arrival_overdue", "departure_today", "departure_overdue"]),
  scheduledDate: dateSchema,
  primaryGuestName: z.string().nullable(),
  primaryGuestPhone: z.string().nullable(),
  roomNames: z.array(z.string()),
  currency: currencySchema,
  folioBalanceMinor: z.string().regex(/^-?\d+$/).nullable(),
  missingIdentityGuestCount: z.number().int().nonnegative(),
  unreadyRoomNames: z.array(z.string()),
  notes: z.string().nullable(),
  isImportantNote: z.boolean(),
});

export const dailyOccupancySummarySchema = z.object({
  totalRooms: z.number().int().nonnegative(),
  inactiveRooms: z.number().int().nonnegative(),
  outOfServiceRooms: z.number().int().nonnegative(),
  sellableRooms: z.number().int().nonnegative(),
  occupiedRooms: z.number().int().nonnegative(),
  vacantRooms: z.number().int().nonnegative(),
  occupancyRate: z.number().min(0).max(100),
});

export const dailyOperationsSummarySchema = z.object({
  businessDate: dateSchema,
  operations: z.array(bookingOperationSchema),
  occupancy: dailyOccupancySummarySchema,
});

export type BookingStatus = z.infer<typeof bookingStatusSchema>;
export type BookingSource = z.infer<typeof bookingSourceSchema>;
export type CancellationReason = z.infer<typeof cancellationReasonSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
export type ExtendBookingStayInput = z.infer<typeof extendBookingStaySchema>;
export type StayShorteningFolioAdjustment = z.infer<typeof stayShorteningFolioAdjustmentSchema>;
export type ShortenBookingStayInput = z.infer<typeof shortenBookingStaySchema>;
export type RoomMoveReason = z.infer<typeof roomMoveReasonSchema>;
export type MoveBookingRoomInput = z.infer<typeof moveBookingRoomSchema>;
export type BookingOperation = z.infer<typeof bookingOperationSchema>;
export type DailyOccupancySummary = z.infer<typeof dailyOccupancySummarySchema>;
export type DailyOperationsSummary = z.infer<typeof dailyOperationsSummarySchema>;
export type BookingHistoryAction = z.infer<typeof bookingHistoryActionSchema>;
export type BookingHistoryEntry = z.infer<typeof bookingHistoryEntrySchema>;
export type ReservationListStatus = z.infer<typeof reservationListStatusSchema>;
export type ReservationListSource = z.infer<typeof reservationListSourceSchema>;
export type ReservationListSort = z.infer<typeof reservationListSortSchema>;
export type ReservationListItem = z.infer<typeof reservationListItemSchema>;
export type ReservationListResponse = z.infer<typeof reservationListResponseSchema>;
export type UpcomingBookingSummaryDay = z.infer<typeof upcomingBookingSummaryDaySchema>;
export type UpcomingBookingSummary = z.infer<typeof upcomingBookingSummarySchema>;
