import { z } from "zod";

import { dateSchema, uuidSchema } from "./common.js";

export const tgaReportMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Rapor ayı YYYY-AA biçiminde olmalıdır.");
export const tgaIsoCodeSchema = z.string().regex(/^[A-Z]{3}$/, "Ülke ISO alpha-3 kodu üç büyük harf olmalıdır.");

const nonNegativeIntegerSchema = z.number().int().nonnegative();
const roomNightAllocationSchema = z.object({
  isoCode: tgaIsoCodeSchema,
  roomNightsByDate: z.record(z.string(), nonNegativeIntegerSchema),
});

const guestArrivalSchema = z.object({ guestStayId: uuidSchema, isoCode: tgaIsoCodeSchema, arrivedOn: dateSchema });
const guestNightSegmentSchema = z.object({ guestStayId: uuidSchema, roomStaySegmentId: uuidSchema, isoCode: tgaIsoCodeSchema, startedOn: dateSchema, endedOn: dateSchema }).refine((value) => value.endedOn >= value.startedOn, "Fiilî misafir segment bitişi başlangıcından önce olamaz.");
const roomStaySegmentSchema = z.object({ roomStaySegmentId: uuidSchema, startedOn: dateSchema, endedOn: dateSchema, roomNightAllocations: z.array(roomNightAllocationSchema).min(1) }).refine((value) => value.endedOn >= value.startedOn, "Fiilî oda segment bitişi başlangıcından önce olamaz.");

export const completedStaySchema = z.object({
  stayId: uuidSchema,
  completedOn: dateSchema,
  guestArrivals: z.array(guestArrivalSchema),
  guestNightSegments: z.array(guestNightSegmentSchema),
  roomStaySegments: z.array(roomStaySegmentSchema),
}).superRefine((stay, context) => {
  const arrivals = new Map<string, string>();
  for (const arrival of stay.guestArrivals) {
    if (arrivals.has(arrival.guestStayId)) context.addIssue({ code: "custom", path: ["guestArrivals"], message: "Aynı konaklamada guestStayId tekil olmalıdır." });
    arrivals.set(arrival.guestStayId, arrival.isoCode);
  }
  const roomSegments = new Set(stay.roomStaySegments.map((segment) => segment.roomStaySegmentId));
  for (const segment of stay.guestNightSegments) {
    if (!arrivals.has(segment.guestStayId) || arrivals.get(segment.guestStayId) !== segment.isoCode) context.addIssue({ code: "custom", path: ["guestNightSegments"], message: "Misafir segmenti arrival snapshot’ı ile eşleşmelidir." });
    if (!roomSegments.has(segment.roomStaySegmentId)) context.addIssue({ code: "custom", path: ["guestNightSegments"], message: "Misafir segmenti mevcut bir oda segmentine bağlanmalıdır." });
    if (segment.endedOn > stay.completedOn) context.addIssue({ code: "custom", path: ["completedOn"], message: "Tamamlanma tarihi segment bitişinden önce olamaz." });
  }
  for (const segment of stay.roomStaySegments) {
    if (segment.endedOn > stay.completedOn) context.addIssue({ code: "custom", path: ["completedOn"], message: "Tamamlanma tarihi oda segmenti bitişinden önce olamaz." });
    for (const allocation of segment.roomNightAllocations) for (const allocationDate of Object.keys(allocation.roomNightsByDate)) {
      if (allocationDate < segment.startedOn || allocationDate >= segment.endedOn) context.addIssue({ code: "custom", path: ["roomStaySegments"], message: "Oda-gece tahsisi segment aralığı içinde olmalıdır." });
    }
  }
  for (const guestId of arrivals.keys()) {
    const segments = stay.guestNightSegments.filter((segment) => segment.guestStayId === guestId).sort((a, b) => a.startedOn.localeCompare(b.startedOn));
    for (let index = 1; index < segments.length; index += 1) if (segments[index]!.startedOn < segments[index - 1]!.endedOn) context.addIssue({ code: "custom", path: ["guestNightSegments"], message: "Aynı misafirin fiilî segmentleri çakışamaz." });
  }
});

export const tgaMonthlyReportInputSchema = z.object({
  id: uuidSchema,
  reportMonth: tgaReportMonthSchema,
  provinceCode: z.string().regex(/^\d+$/),
  districtCode: z.string().regex(/^\d+$/),
  roomCount: nonNegativeIntegerSchema,
  bedCount: nonNegativeIntegerSchema,
  openDays: nonNegativeIntegerSchema,
  averageNetEurPrice: z.number().nonnegative().optional(),
  stays: z.array(completedStaySchema),
}).superRefine((value, context) => {
  const [year, month] = value.reportMonth.split("-").map(Number);
  const monthDays = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  if (value.openDays > monthDays) context.addIssue({ code: "custom", path: ["openDays"], message: "Açık gün sayısı rapor ayının gün sayısını aşamaz." });
});

const tgaCountryDataSchema = z.object({
  iso_kodu: tgaIsoCodeSchema,
  haftaici_toplam_giris_yapan_misafir: nonNegativeIntegerSchema,
  haftasonu_toplam_giris_yapan_misafir: nonNegativeIntegerSchema,
  haftaici_toplam_geceleme: nonNegativeIntegerSchema,
  haftasonu_toplam_geceleme: nonNegativeIntegerSchema,
  haftaici_toplam_satilan_oda_gece: nonNegativeIntegerSchema,
  haftasonu_toplam_satilan_oda_gece: nonNegativeIntegerSchema,
});

export const tgaMonthlyReportPayloadSchema = z.object({
  id: uuidSchema,
  rapor_tarihi: tgaReportMonthSchema,
  il_kodu: z.string().regex(/^\d+$/),
  ilce_kodu: z.string().regex(/^\d+$/),
  oda_sayisi: nonNegativeIntegerSchema,
  yatak_sayisi: nonNegativeIntegerSchema,
  tesisin_aylik_acik_oldugu_gun_sayisi: nonNegativeIntegerSchema,
  aylik_ortalama_fiyat: z.number().nonnegative().optional(),
  data: z.array(tgaCountryDataSchema),
});

export type CompletedStay = z.infer<typeof completedStaySchema>;
export type TgaMonthlyReportInput = z.infer<typeof tgaMonthlyReportInputSchema>;
export type TgaMonthlyReportPayload = z.infer<typeof tgaMonthlyReportPayloadSchema>;

export const tgaMonthlyPreviewInputSchema = z.object({
  propertyId: uuidSchema,
  reportMonth: tgaReportMonthSchema,
  openDays: nonNegativeIntegerSchema,
  averageNetEurPrice: z.number().nonnegative().optional(),
}).superRefine((value, context) => {
  const [year, month] = value.reportMonth.split("-").map(Number);
  const monthDays = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  if (value.openDays > monthDays) context.addIssue({ code: "custom", path: ["openDays"], message: "Açık gün sayısı rapor ayının gün sayısını aşamaz." });
});

export const tgaSubmissionStatusSchema = z.enum(["sending", "accepted", "rejected", "outcome_unknown"]);
export const tgaIntegrationStatusSchema = z.object({ testConfigured: z.boolean(), endpointLabel: z.literal("TGA test ortamı") });
export const tgaSubmissionSchema = z.object({
  id: uuidSchema,
  snapshotId: uuidSchema,
  reportMonth: tgaReportMonthSchema,
  environment: z.literal("test"),
  attemptNumber: z.number().int().positive(),
  credentialVersion: z.number().int().positive().nullable().default(null),
  status: tgaSubmissionStatusSchema,
  httpStatus: z.number().int().nullable(),
  requestId: z.string().nullable(),
  apiVersion: z.string().nullable(),
  message: z.string().nullable(),
  errors: z.array(z.unknown()),
  createdByName: z.string(),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
});
export const tgaSubmissionListSchema = z.array(tgaSubmissionSchema);

export const tgaPreviewBlockerCodeSchema = z.enum([
  "TGA_CONFIG_MISSING",
  "TGA_CONFIG_DISABLED",
  "INVALID_NATIONALITY",
  "OPEN_ROOM_SEGMENT",
  "OPEN_GUEST_SEGMENT",
  "MISSING_ROOM_NIGHT_COUNTRY",
  "AMBIGUOUS_ROOM_NIGHT_COUNTRY",
  "NO_COMPLETED_STAY",
  "PRICE_REQUIRED",
]);

export const tgaMonthlyPreviewBlockerSchema = z.object({
  code: tgaPreviewBlockerCodeSchema,
  message: z.string(),
  bookingId: uuidSchema.optional(),
});

export const tgaMonthlyPreviewResponseSchema = z.object({
  propertyId: uuidSchema,
  reportMonth: tgaReportMonthSchema,
  status: z.enum(["ready", "blocked"]),
  blockers: z.array(tgaMonthlyPreviewBlockerSchema),
  payload: tgaMonthlyReportPayloadSchema.nullable(),
  sourceSummary: z.object({
    completedStayCount: nonNegativeIntegerSchema,
    roomSegmentCount: nonNegativeIntegerSchema,
    guestSegmentCount: nonNegativeIntegerSchema,
  }),
});

export const tgaMonthlyDraftSnapshotSummarySchema = z.object({
  completedStayCount: nonNegativeIntegerSchema,
  roomSegmentCount: nonNegativeIntegerSchema,
  guestSegmentCount: nonNegativeIntegerSchema,
});

export const tgaMonthlyDraftSnapshotSchema = z.object({
  id: uuidSchema,
  propertyId: uuidSchema,
  reportMonth: tgaReportMonthSchema,
  revision: z.number().int().positive(),
  contentHash: z.string().length(64),
  payload: tgaMonthlyReportPayloadSchema,
  sourceSummary: tgaMonthlyDraftSnapshotSummarySchema,
  openDays: nonNegativeIntegerSchema,
  averageNetEurPrice: z.number().nonnegative().nullable(),
  createdByName: z.string(),
  createdAt: z.string(),
});

export const tgaMonthlyDraftSnapshotListQuerySchema = z.object({
  propertyId: uuidSchema,
  reportMonth: tgaReportMonthSchema.optional(),
});

export const tgaMonthlyDraftSnapshotListResponseSchema = z.array(tgaMonthlyDraftSnapshotSchema);

export type TgaMonthlyPreviewInput = z.infer<typeof tgaMonthlyPreviewInputSchema>;
export type TgaMonthlyPreviewResponse = z.infer<typeof tgaMonthlyPreviewResponseSchema>;
export type TgaMonthlyPreviewBlocker = z.infer<typeof tgaMonthlyPreviewBlockerSchema>;
export type TgaMonthlyDraftSnapshot = z.infer<typeof tgaMonthlyDraftSnapshotSchema>;
export type TgaSubmission = z.infer<typeof tgaSubmissionSchema>;
export type TgaIntegrationStatus = z.infer<typeof tgaIntegrationStatusSchema>;
export type TgaMonthlyDraftSnapshotListQuery = z.infer<typeof tgaMonthlyDraftSnapshotListQuerySchema>;
