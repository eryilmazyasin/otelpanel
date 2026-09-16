import { tgaMonthlyReportInputSchema, type CompletedStay, type TgaMonthlyReportInput, type TgaMonthlyReportPayload } from "@otelpanel/contracts";

type Totals = { wa: number; we: number; wn: number; wen: number; wr: number; wer: number };
export class TgaReadinessError extends Error { constructor(message: string) { super(message); this.name = "TgaReadinessError"; } }
const day = (value: string) => Date.parse(`${value}T00:00:00Z`);
const date = (value: number) => new Date(value).toISOString().slice(0, 10);
const weekend = (value: number) => [5, 6].includes(new Date(value).getUTCDay());
const bounds = (month: string) => { const start = day(`${month}-01`); const next = new Date(start); next.setUTCMonth(next.getUTCMonth() + 1); return { start, end: next.getTime(), days: (next.getTime() - start) / 86_400_000 }; };
const empty = (): Totals => ({ wa: 0, we: 0, wn: 0, wen: 0, wr: 0, wer: 0 });
const addStay = (totals: Map<string, Totals>, stay: CompletedStay, from: number, to: number) => {
  const guestIds = new Set(stay.guestArrivals.map((item) => item.guestStayId));
  const guestCountries = new Map(stay.guestArrivals.map((item) => [item.guestStayId, item.isoCode]));
  for (const segment of stay.guestNightSegments) {
    if (!guestIds.has(segment.guestStayId) || guestCountries.get(segment.guestStayId) !== segment.isoCode) throw new TgaReadinessError(`Konaklama ${stay.stayId} misafir snapshot'ı eşleşmiyor.`);
    for (let cursor = Math.max(from, day(segment.startedOn)); cursor < Math.min(to, day(segment.endedOn)); cursor += 86_400_000) { const item = totals.get(segment.isoCode) ?? empty(); if (weekend(cursor)) item.wen += 1; else item.wn += 1; totals.set(segment.isoCode, item); }
  }
  for (const arrival of stay.guestArrivals) { const arrived = day(arrival.arrivedOn); if (arrived < from || arrived >= to) continue; const item = totals.get(arrival.isoCode) ?? empty(); if (weekend(arrived)) item.we += 1; else item.wa += 1; totals.set(arrival.isoCode, item); }
  for (const segment of stay.roomStaySegments) for (let cursor = Math.max(from, day(segment.startedOn)); cursor < Math.min(to, day(segment.endedOn)); cursor += 86_400_000) { const key = date(cursor); const allocations = segment.roomNightAllocations.filter((item) => (item.roomNightsByDate[key] ?? 0) > 0); if (allocations.length !== 1 || (allocations[0]?.roomNightsByDate[key] ?? 0) !== 1) throw new TgaReadinessError(`Konaklama ${stay.stayId} için oda-gece ülke tahsisi eksik veya belirsiz.`); const item = totals.get(allocations[0]!.isoCode) ?? empty(); if (weekend(cursor)) item.wer += 1; else item.wr += 1; totals.set(allocations[0]!.isoCode, item); }
};
export const buildTgaMonthlyReport = (input: TgaMonthlyReportInput): TgaMonthlyReportPayload => {
  let parsed: TgaMonthlyReportInput; try { parsed = tgaMonthlyReportInputSchema.parse(input); } catch { throw new TgaReadinessError("TGA raporu için fiilî veriler hazır değil."); }
  const range = bounds(parsed.reportMonth); if (parsed.openDays > range.days) throw new TgaReadinessError("Açık gün sayısı rapor ayını aşamaz.");
  if (parsed.openDays === 0) return { id: parsed.id, rapor_tarihi: parsed.reportMonth, il_kodu: parsed.provinceCode, ilce_kodu: parsed.districtCode, oda_sayisi: parsed.roomCount, yatak_sayisi: parsed.bedCount, tesisin_aylik_acik_oldugu_gun_sayisi: 0, data: [] };
  if (parsed.averageNetEurPrice === undefined) throw new TgaReadinessError("Açık ay için net EUR fiyatı gereklidir.");
  const totals = new Map<string, Totals>(); for (const stay of parsed.stays) { if (!stay.completedOn) throw new TgaReadinessError("Yalnız tamamlanmış konaklamalar raporlanabilir."); addStay(totals, stay, range.start, range.end); }
  if (!totals.size) throw new TgaReadinessError("Açık ay için tamamlanmış fiilî konaklama bulunamadı.");
  return { id: parsed.id, rapor_tarihi: parsed.reportMonth, il_kodu: parsed.provinceCode, ilce_kodu: parsed.districtCode, oda_sayisi: parsed.roomCount, yatak_sayisi: parsed.bedCount, tesisin_aylik_acik_oldugu_gun_sayisi: parsed.openDays, aylik_ortalama_fiyat: parsed.averageNetEurPrice, data: [...totals].map(([iso, v]) => ({ iso_kodu: iso, haftaici_toplam_giris_yapan_misafir: v.wa, haftasonu_toplam_giris_yapan_misafir: v.we, haftaici_toplam_geceleme: v.wn, haftasonu_toplam_geceleme: v.wen, haftaici_toplam_satilan_oda_gece: v.wr, haftasonu_toplam_satilan_oda_gece: v.wer })) };
};
