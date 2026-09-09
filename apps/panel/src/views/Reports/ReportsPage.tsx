import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ChartColumn, Info, RotateCcw } from "lucide-react";

import type { OccupancyForecast } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";

const rateFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

export function ReportsPage() {
  const property = useAuthStore((state) => state.session?.property);
  const forecastQuery = useQuery({
    queryKey: ["occupancy-forecast", property?.id, 7],
    queryFn: () => apiRequest<OccupancyForecast>(`/reports/occupancy-forecast?propertyId=${property?.id}&days=7`),
    enabled: Boolean(property),
  });

  if (!property) return null;
  const forecast = forecastQuery.data;

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><ChartColumn size={21} /></span>
          <div>
            <p className="mb-1 text-sm font-medium text-teal-700">Yönetim özeti</p>
            <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Raporlar</h1>
            <p className="mb-0 mt-2 text-sm text-slate-500">Yaklaşan oda doluluğunu inceleyerek operasyon hazırlığını planlayın.</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" disabled={forecastQuery.isFetching} onClick={() => forecastQuery.refetch()}><RotateCcw size={14} />{forecastQuery.isFetching ? "Yenileniyor…" : "Yenile"}</Button>
      </div>

      {forecastQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Doluluk görünümü hazırlanıyor…</div>}
      {forecastQuery.error && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Doluluk görünümü yüklenemedi: {forecastQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => forecastQuery.refetch()}>Tekrar dene</Button></div>}

      {forecast && <>
        <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="occupancy-forecast-title">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 id="occupancy-forecast-title" className="m-0 text-base font-semibold text-slate-900">7 günlük beklenen doluluk</h2>
            <p className="mb-0 mt-1 text-xs text-slate-500">Onaylı ve devam eden rezervasyonların oda gecelerine göre hesaplanır.</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-b-xl bg-slate-200 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {forecast.days.map((day, index) => (
              <article key={day.date} className="bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="m-0 text-xs font-medium capitalize text-slate-600">{format(new Date(`${day.date}T12:00:00`), "EEE", { locale: tr })}</p>
                    <p className="mb-0 mt-0.5 text-sm font-semibold text-slate-900">{format(new Date(`${day.date}T12:00:00`), "d MMM", { locale: tr })}</p>
                  </div>
                  {index === 0 && <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">Bugün</span>}
                </div>
                <p className="mb-0 mt-4 text-2xl font-semibold tabular-nums text-slate-900">%{rateFormatter.format(day.occupancyRate)}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-500" style={{ width: `${day.occupancyRate}%` }} /></div>
                <p className="mb-0 mt-3 text-xs font-medium text-slate-700">{day.reservedRooms} / {day.sellableRooms} oda rezerve</p>
                <p className="mb-0 mt-1 text-[11px] leading-4 text-slate-500">{day.availableRooms} müsait{day.outOfServiceRooms > 0 ? ` · ${day.outOfServiceRooms} satış dışı` : ""}</p>
              </article>
            ))}
          </div>
        </section>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><Info className="mt-0.5 shrink-0 text-slate-400" size={14} /><p className="m-0">Beklenen doluluk, henüz check-in yapılmamış onaylı rezervasyonları da içerir. Takvimdeki günlük doluluk ise yalnızca gerçekleşen check-in'leri gösterir.</p></div>
      </>}
    </PageContainer>
  );
}
