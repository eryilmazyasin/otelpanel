import { describe, expect, it } from "vitest";
import { completedStaySchema, tgaMonthlyDraftSnapshotSchema, tgaMonthlyPreviewResponseSchema, tgaMonthlyReportPayloadSchema } from "./tga.js";
const id = "550e8400-e29b-41d4-a716-446655440000";
describe("TGA contracts", () => {
  it("models arrivals separately from guest-night and physical room segments", () => {
    expect(completedStaySchema.parse({ stayId: id, completedOn: "2026-09-20", guestArrivals: [{ guestStayId: id, isoCode: "TUR", arrivedOn: "2026-09-11" }], guestNightSegments: [], roomStaySegments: [] }).stayId).toBe(id);
  });
  it("keeps v6 price at payload root", () => {
    expect(tgaMonthlyReportPayloadSchema.parse({ id, rapor_tarihi: "2026-09", il_kodu: "34", ilce_kodu: "1103", oda_sayisi: 1, yatak_sayisi: 2, tesisin_aylik_acik_oldugu_gun_sayisi: 30, aylik_ortalama_fiyat: 45, data: [] }).aylik_ortalama_fiyat).toBe(45);
  });
  it("rejects duplicate arrivals and orphan or overlapping guest segments", () => {
    const guest = { guestStayId: id, isoCode: "TUR", arrivedOn: "2026-09-10" };
    const room = { roomStaySegmentId: "650e8400-e29b-41d4-a716-446655440000", startedOn: "2026-09-10", endedOn: "2026-09-12", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-10": 1, "2026-09-11": 1 } }] };
    expect(completedStaySchema.safeParse({ stayId: id, completedOn: "2026-09-12", guestArrivals: [guest, guest], guestNightSegments: [], roomStaySegments: [room] }).success).toBe(false);
    expect(completedStaySchema.safeParse({ stayId: id, completedOn: "2026-09-12", guestArrivals: [guest], guestNightSegments: [{ guestStayId: id, roomStaySegmentId: "850e8400-e29b-41d4-a716-446655440000", isoCode: "TUR", startedOn: "2026-09-10", endedOn: "2026-09-11" }], roomStaySegments: [room] }).success).toBe(false);
  });
  it("parses a structured monthly preview response without personal data", () => {
    const result = tgaMonthlyPreviewResponseSchema.parse({ propertyId: id, reportMonth: "2026-09", status: "blocked", blockers: [{ code: "OPEN_ROOM_SEGMENT", message: "Fiilî oda segmenti henüz kapanmamış.", bookingId: id }], payload: null, sourceSummary: { completedStayCount: 0, roomSegmentCount: 1, guestSegmentCount: 0 } });
    expect(result.blockers[0]?.code).toBe("OPEN_ROOM_SEGMENT");
  });
  it("parses an immutable snapshot summary and payload", () => {
    const result = tgaMonthlyDraftSnapshotSchema.parse({ id, propertyId: id, reportMonth: "2026-09", revision: 2, contentHash: "a".repeat(64), payload: { id, rapor_tarihi: "2026-09", il_kodu: "34", ilce_kodu: "1103", oda_sayisi: 1, yatak_sayisi: 2, tesisin_aylik_acik_oldugu_gun_sayisi: 30, data: [] }, sourceSummary: { completedStayCount: 1, roomSegmentCount: 1, guestSegmentCount: 1 }, openDays: 30, averageNetEurPrice: 45, createdByName: "Demo Yönetici", createdAt: "2026-09-16T10:00:00.000Z" });
    expect(result.revision).toBe(2);
  });
});
