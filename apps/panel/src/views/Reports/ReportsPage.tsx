import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowDownToLine, ArrowUpFromLine, ChartColumn, ChevronRight, Info, RotateCcw } from "lucide-react";
import { useDeferredValue, useState } from "react";

import type { OccupancyForecast, OpenBalancesReport } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingStatusStyles } from "../Calendar/bookingStatusStyles.js";
import type { OpenBalanceFilter } from "./Reports.types.js";
import { formatReportMoney, getOpenBalancesView, openBalanceStatusLabels } from "./openBalancesPresentation.js";

const rateFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

export function ReportsPage() {
  const property = useAuthStore((state) => state.session?.property);
  const [balanceFilter, setBalanceFilter] = useState<OpenBalanceFilter>("all");
  const [balanceSearch, setBalanceSearch] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const deferredBalanceSearch = useDeferredValue(balanceSearch);
  const forecastQuery = useQuery({
    queryKey: ["occupancy-forecast", property?.id, 7],
    queryFn: () => apiRequest<OccupancyForecast>(`/reports/occupancy-forecast?propertyId=${property?.id}&days=7`),
    enabled: Boolean(property),
  });
  const openBalancesQuery = useQuery({
    queryKey: ["open-balances", property?.id],
    queryFn: () => apiRequest<OpenBalancesReport>(`/reports/open-balances?propertyId=${property?.id}`),
    enabled: Boolean(property),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", property?.id],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${property?.id}`),
    enabled: Boolean(property && selectedBookingId),
  });
  const bookingQuery = useQuery({
    queryKey: ["booking", selectedBookingId],
    queryFn: () => apiRequest<Booking>(`/bookings/${selectedBookingId}`),
    enabled: Boolean(selectedBookingId),
    staleTime: 0,
  });

  if (!property) return null;
  const forecast = forecastQuery.data;
  const openBalances = openBalancesQuery.data;
  const balanceView = getOpenBalancesView(openBalances?.items ?? [], balanceFilter, deferredBalanceSearch);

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

      <section id="open-balances" className="mt-5 scroll-mt-5" aria-labelledby="open-balances-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 id="open-balances-title" className="m-0 text-base font-semibold text-slate-900">Açık bakiyeler</h2><p className="mb-0 mt-1 text-xs text-slate-500">Tahsilat veya iade işlemi bekleyen açık folyolar.</p></div>
          <Button size="sm" variant="secondary" disabled={openBalancesQuery.isFetching} onClick={() => openBalancesQuery.refetch()}><RotateCcw size={14} />{openBalancesQuery.isFetching ? "Yenileniyor…" : "Yenile"}</Button>
        </div>
        {openBalancesQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Açık bakiyeler yükleniyor…</div>}
        {openBalancesQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Açık bakiyeler yüklenemedi: {openBalancesQuery.error.message}</div>}
        {openBalances && <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <article className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="m-0 flex items-center gap-1.5 text-xs font-medium text-amber-700"><ArrowDownToLine size={14} />Tahsil edilecek</p><p className="mb-0 mt-2 text-xl font-semibold tabular-nums text-amber-950">{formatReportMoney(openBalances.totalReceivableMinor, openBalances.currency)}</p><p className="mb-0 mt-1 text-xs text-amber-700">{openBalances.receivableCount} açık folyo</p></article>
            <article className="rounded-xl border border-violet-200 bg-violet-50 p-4"><p className="m-0 flex items-center gap-1.5 text-xs font-medium text-violet-700"><ArrowUpFromLine size={14} />İade edilecek / fazla ödeme</p><p className="mb-0 mt-2 text-xl font-semibold tabular-nums text-violet-950">{formatReportMoney(openBalances.totalCreditMinor, openBalances.currency)}</p><p className="mb-0 mt-1 text-xs text-violet-700">{openBalances.creditCount} açık folyo</p></article>
          </div>
          <FilterToolbar
            options={[
              { value: "all", label: "Tümü", count: balanceView.counts.all },
              { value: "receivable", label: "Tahsil edilecek", count: balanceView.counts.receivable },
              { value: "credit", label: "İade edilecek", count: balanceView.counts.credit },
            ]}
            value={balanceFilter}
            onValueChange={setBalanceFilter}
            searchValue={balanceSearch}
            onSearchChange={setBalanceSearch}
            searchLabel="Açık bakiye ara"
            searchPlaceholder="Misafir, oda veya rezervasyon kodu"
          />
          {balanceView.items.length > 0 ? <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {balanceView.items.map((item) => {
              const isReceivable = BigInt(item.balanceMinor) > 0n;
              return <article key={item.folioId} className="grid gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="truncate text-sm font-semibold text-slate-900">{item.primaryGuestName ?? "Misafir atanmamış"}</strong><span className={cn("rounded-md px-2 py-0.5 text-[10px] font-medium", bookingStatusStyles[item.bookingStatus].roomBadge)}>{openBalanceStatusLabels[item.bookingStatus]}</span></div><p className="mb-0 mt-1 truncate text-xs text-slate-500">Oda {item.roomNames.join(", ")} · {item.confirmationCode} · Çıkış {format(new Date(`${item.checkOut}T12:00:00`), "d MMM yyyy", { locale: tr })}</p></div>
                <div className="md:text-right"><span className={cn("block text-[11px] font-medium", isReceivable ? "text-amber-700" : "text-violet-700")}>{isReceivable ? "Tahsil edilecek" : "İade edilecek"}</span><strong className={cn("mt-0.5 block text-sm font-semibold tabular-nums", isReceivable ? "text-amber-950" : "text-violet-950")}>{formatReportMoney((isReceivable ? BigInt(item.balanceMinor) : -BigInt(item.balanceMinor)).toString(), openBalances.currency)}</strong></div>
                <Button size="sm" variant="ghost" disabled={selectedBookingId === item.bookingId && bookingQuery.isLoading} onClick={() => setSelectedBookingId(item.bookingId)}>Detay <ChevronRight size={14} /></Button>
              </article>;
            })}
          </div> : <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Seçili filtrelerle eşleşen açık bakiye bulunamadı.</div>}
        </>}
      </section>
      {bookingQuery.error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Rezervasyon detayı açılamadı: {bookingQuery.error.message}</div>}
      <ReservationDrawer booking={bookingQuery.data ?? null} selection={null} rooms={roomsQuery.data ?? []} open={Boolean(selectedBookingId && bookingQuery.data)} onOpenChange={(open) => { if (!open) setSelectedBookingId(null); }} />
    </PageContainer>
  );
}
