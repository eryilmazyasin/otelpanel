import { describe, expect, it } from "vitest";
import { buildTgaMonthlyReport, TgaReadinessError } from "./tga-monthly-report.js";
const id = "550e8400-e29b-41d4-a716-446655440000";
const base = { id, reportMonth: "2026-09", provinceCode: "34", districtCode: "1103", roomCount: 10, bedCount: 20, openDays: 30, averageNetEurPrice: 50 };
const stay = { stayId: id, completedOn: "2026-09-20", guestArrivals: [{ guestStayId: id, isoCode: "TUR", arrivedOn: "2026-09-11" }], guestNightSegments: [{ guestStayId: id, roomStaySegmentId: id, isoCode: "TUR", startedOn: "2026-09-11", endedOn: "2026-09-13" }], roomStaySegments: [{ roomStaySegmentId: id, startedOn: "2026-09-11", endedOn: "2026-09-13", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-11": 1, "2026-09-12": 1 } }] }] };
describe("TGA v6 monthly report", () => {
  it("counts one arrival and physical nights separately across a move", () => {
    const report = buildTgaMonthlyReport({ ...base, stays: [{ ...stay, guestNightSegments: [{ ...stay.guestNightSegments[0]!, endedOn: "2026-09-12" }, { ...stay.guestNightSegments[0]!, roomStaySegmentId: "650e8400-e29b-41d4-a716-446655440000", startedOn: "2026-09-12", endedOn: "2026-09-14" }], roomStaySegments: [{ ...stay.roomStaySegments[0]!, endedOn: "2026-09-12", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-11": 1 } }] }, { ...stay.roomStaySegments[0]!, roomStaySegmentId: "650e8400-e29b-41d4-a716-446655440000", startedOn: "2026-09-12", endedOn: "2026-09-14", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-12": 1, "2026-09-13": 1 } }] }] }] });
    expect(report.data[0]).toMatchObject({ haftaici_toplam_giris_yapan_misafir: 0, haftasonu_toplam_geceleme: 2, haftaici_toplam_geceleme: 1, haftasonu_toplam_satilan_oda_gece: 2, haftaici_toplam_satilan_oda_gece: 1 });
  });
  it("clips month and blocks missing allocation", () => {
    expect(() => buildTgaMonthlyReport({ ...base, stays: [{ ...stay, completedOn: "2026-09-20", guestNightSegments: [{ ...stay.guestNightSegments[0]!, startedOn: "2026-08-30", endedOn: "2026-09-03" }], roomStaySegments: [{ ...stay.roomStaySegments[0]!, startedOn: "2026-09-01", endedOn: "2026-09-03", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-01": 1, "2026-09-02": 1 } }] }] }] })).not.toThrow();
    expect(() => buildTgaMonthlyReport({ ...base, stays: [{ ...stay, roomStaySegments: [{ ...stay.roomStaySegments[0]!, roomNightAllocations: [] }] }] })).toThrow(TgaReadinessError);
  });
  it("rejects incomplete stay input and keeps closed month empty", () => {
    expect(() => buildTgaMonthlyReport({ ...base, stays: [] })).toThrow(TgaReadinessError);
    expect(buildTgaMonthlyReport({ ...base, openDays: 0, averageNetEurPrice: undefined, stays: [] })).toMatchObject({ id, data: [] });
  });
  it("counts three guests as people and two physical rooms as room nights", () => {
    const guests = ["650e8400-e29b-41d4-a716-446655440000", "750e8400-e29b-41d4-a716-446655440000", "850e8400-e29b-41d4-a716-446655440000"];
    const report = buildTgaMonthlyReport({ ...base, stays: [{ stayId: "950e8400-e29b-41d4-a716-446655440000", completedOn: "2026-09-20", guestArrivals: guests.map((guestStayId, index) => ({ guestStayId, isoCode: index === 2 ? "DEU" : "TUR", arrivedOn: "2026-09-10" })), guestNightSegments: guests.map((guestStayId, index) => ({ guestStayId, roomStaySegmentId: index === 2 ? "a50e8400-e29b-41d4-a716-446655440000" : id, isoCode: index === 2 ? "DEU" : "TUR", startedOn: "2026-09-10", endedOn: "2026-09-12" })), roomStaySegments: [{ roomStaySegmentId: id, startedOn: "2026-09-10", endedOn: "2026-09-12", roomNightAllocations: [{ isoCode: "TUR", roomNightsByDate: { "2026-09-10": 1, "2026-09-11": 1 } }] }, { roomStaySegmentId: "a50e8400-e29b-41d4-a716-446655440000", startedOn: "2026-09-10", endedOn: "2026-09-12", roomNightAllocations: [{ isoCode: "DEU", roomNightsByDate: { "2026-09-10": 1, "2026-09-11": 1 } }] }] }] });
    expect(report.data.find((row) => row.iso_kodu === "TUR")).toMatchObject({ haftaici_toplam_geceleme: 2, haftaici_toplam_satilan_oda_gece: 1 });
    expect(report.data.find((row) => row.iso_kodu === "DEU")).toMatchObject({ haftaici_toplam_geceleme: 1, haftaici_toplam_satilan_oda_gece: 1 });
  });
});
