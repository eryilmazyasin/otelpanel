import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowDownToLine, ArrowUpFromLine, BedDouble, Ban, CalendarDays, ChartColumn, ChevronRight, DoorOpen, Info, Printer, Route, RotateCcw, UserX, WalletCards, X } from "lucide-react";
import { useDeferredValue, useState } from "react";

import { getBusinessDate, type OccupancyForecast, type OpenBalancesReport, type SourcePerformanceReport, type TgaIntegrationStatus, type TgaMonthlyDraftSnapshot, type TgaMonthlyPreviewResponse, type TgaSubmission } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { Select } from "../../components/ui/Select.js";
import { Link } from "react-router-dom";
import { apiRequest } from "../../lib/api.js";
import { getBookingSourceLabel } from "../../lib/bookingSource.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingStatusStyles, cancelledBookingStyles } from "../Calendar/bookingStatusStyles.js";
import type { OccupancyRangeDays, OpenBalanceFilter, ReportTab, SourcePerformanceDateRange } from "./Reports.types.js";
import { getOccupancyForecastSummary, getOccupancyTone } from "./occupancyPresentation.js";
import { formatReportMoney, getOpenBalancesView, openBalanceStatusLabels } from "./openBalancesPresentation.js";
import { getReportTabFromHash } from "./reportsNavigation.js";
import { getSourcePerformanceMonthRange, getSourcePerformanceRate } from "./sourcePerformancePresentation.js";

const rateFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const reportTabs = [
  { value: "occupancy" as const, label: "Beklenen doluluk", icon: ChartColumn },
  { value: "source-performance" as const, label: "Rezervasyon kaynakları", icon: Route },
  { value: "open-balances" as const, label: "Açık bakiyeler", icon: WalletCards },
  { value: "tga-monthly" as const, label: "TGA aylık taslak", icon: BedDouble },
];

export function ReportsPage() {
  const property = useAuthStore((state) => state.session?.property);
  const role = useAuthStore((state) => state.session?.role);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const visibleReportTabs = reportTabs.filter((tab) => tab.value !== "tga-monthly" || role === "owner" || role === "manager");
  const reportSelectOptions = visibleReportTabs.map((tab) => ({ value: tab.value, label: tab.label }));
  const businessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const defaultSourceRange = getSourcePerformanceMonthRange(businessDate || format(new Date(), "yyyy-MM-dd"));
  const [balanceFilter, setBalanceFilter] = useState<OpenBalanceFilter>("all");
  const [balanceSearch, setBalanceSearch] = useState("");
  const [occupancyRangeDays, setOccupancyRangeDays] = useState<OccupancyRangeDays>(7);
  const [selectedForecastDate, setSelectedForecastDate] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<ReportTab>(() => getReportTabFromHash(window.location.hash));
  const [selectedSourceRange, setSelectedSourceRange] = useState<SourcePerformanceDateRange | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [tgaMonth, setTgaMonth] = useState(businessDate.slice(0, 7));
  const [tgaOpenDays, setTgaOpenDays] = useState("");
  const [tgaPrice, setTgaPrice] = useState("");
  const [tgaPreviewInputKey, setTgaPreviewInputKey] = useState<string | null>(null);
  const [selectedTgaSnapshotId, setSelectedTgaSnapshotId] = useState<string | null>(null);
  const parsedTgaOpenDays = tgaOpenDays === "" || !/^\d+$/.test(tgaOpenDays) ? null : Number(tgaOpenDays);
  const tgaOpenDaysIsValid = parsedTgaOpenDays !== null && Number.isSafeInteger(parsedTgaOpenDays) && parsedTgaOpenDays >= 0;
  const deferredBalanceSearch = useDeferredValue(balanceSearch);
  const sourceRange = selectedSourceRange ?? defaultSourceRange;
  const sourceRangeIsValid = sourceRange.from <= sourceRange.to;
  const forecastQuery = useQuery({
    queryKey: ["occupancy-forecast", property?.id, occupancyRangeDays],
    queryFn: () => apiRequest<OccupancyForecast>(`/reports/occupancy-forecast?propertyId=${property?.id}&days=${occupancyRangeDays}`),
    enabled: Boolean(property && activeReport === "occupancy"),
  });
  const openBalancesQuery = useQuery({
    queryKey: ["open-balances", property?.id],
    queryFn: () => apiRequest<OpenBalancesReport>(`/reports/open-balances?propertyId=${property?.id}`),
    enabled: Boolean(property && activeReport === "open-balances"),
  });
  const sourcePerformanceQuery = useQuery({
    queryKey: ["source-performance", property?.id, sourceRange.from, sourceRange.to],
    queryFn: () => apiRequest<SourcePerformanceReport>(`/reports/source-performance?propertyId=${property?.id}&from=${sourceRange.from}&to=${sourceRange.to}`),
    enabled: Boolean(property && sourceRangeIsValid && activeReport === "source-performance"),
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
  const tgaPreviewMutation = useMutation({
    mutationFn: () => {
      if (!tgaOpenDaysIsValid || parsedTgaOpenDays === null) throw new Error("Açık gün sayısını geçerli bir tam sayı olarak girin.");
      return apiRequest<TgaMonthlyPreviewResponse>("/reports/tga-monthly-preview", { method: "POST", body: JSON.stringify({ propertyId: property?.id, reportMonth: tgaMonth, openDays: parsedTgaOpenDays, ...(parsedTgaOpenDays > 0 && tgaPrice !== "" ? { averageNetEurPrice: Number(tgaPrice) } : {}) }) });
    },
    onSuccess: () => setTgaPreviewInputKey(JSON.stringify({ propertyId: property?.id, reportMonth: tgaMonth, openDays: parsedTgaOpenDays, averageNetEurPrice: parsedTgaOpenDays === 0 ? undefined : (tgaPrice === "" ? undefined : Number(tgaPrice)) })),
  });
  const tgaSnapshotsQuery = useQuery({
    queryKey: ["tga-monthly-snapshots", property?.id, tgaMonth],
    queryFn: () => apiRequest<TgaMonthlyDraftSnapshot[]>(`/reports/tga-monthly-snapshots?propertyId=${property?.id}&reportMonth=${tgaMonth}`),
    enabled: Boolean(property && activeReport === "tga-monthly" && /^\d{4}-\d{2}$/.test(tgaMonth)),
  });
  const tgaIntegrationStatusQuery = useQuery({
    queryKey: ["tga-integration-status", property?.id],
    queryFn: () => apiRequest<TgaIntegrationStatus>(`/reports/tga-integration-status?propertyId=${property?.id}`),
    enabled: Boolean(property && activeReport === "tga-monthly"),
  });
  const tgaSubmissionsQuery = useQuery({
    queryKey: ["tga-submissions", selectedTgaSnapshotId],
    queryFn: () => apiRequest<TgaSubmission[]>(`/reports/tga-monthly-snapshots/${selectedTgaSnapshotId}/submissions`),
    enabled: Boolean(selectedTgaSnapshotId),
  });
  const tgaSnapshotMutation = useMutation({
    mutationFn: () => {
      if (!tgaPreviewMutation.data || tgaPreviewMutation.data.status !== "ready") throw new Error("Önce hazır bir TGA taslağı oluşturun.");
      if (tgaPreviewInputKey !== JSON.stringify({ propertyId: property?.id, reportMonth: tgaMonth, openDays: parsedTgaOpenDays, averageNetEurPrice: parsedTgaOpenDays === 0 ? undefined : (tgaPrice === "" ? undefined : Number(tgaPrice)) })) throw new Error("Form değişti; kaydetmeden önce taslağı yeniden oluşturun.");
      return apiRequest<TgaMonthlyDraftSnapshot>("/reports/tga-monthly-snapshots", { method: "POST", body: JSON.stringify({ propertyId: property?.id, reportMonth: tgaMonth, openDays: parsedTgaOpenDays, ...(parsedTgaOpenDays! > 0 && tgaPrice !== "" ? { averageNetEurPrice: Number(tgaPrice) } : {}) }) });
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["tga-monthly-snapshots", property?.id, tgaMonth] }); },
  });
  const tgaSubmissionMutation = useMutation({
    mutationFn: (snapshotId: string) => apiRequest<TgaSubmission>(`/reports/tga-monthly-snapshots/${snapshotId}/test-submissions`, { method: "POST", headers: { "Idempotency-Key": crypto.randomUUID() } }),
    onSuccess: (_, snapshotId) => { setSelectedTgaSnapshotId(snapshotId); void queryClient.invalidateQueries({ queryKey: ["tga-submissions", snapshotId] }); },
  });
  const submitTgaSnapshot = async (snapshotId: string) => {
    await confirm({
      title: "TGA test ortamına gönder",
      description: "Bu işlem kaydedilmiş snapshot’ı TGA’nın test ortamına gönderecektir. Gerçek işletme sistemine gönderim yapılmaz; yine de dış sistemde bir test kaydı oluşturulur.",
      confirmLabel: "Test ortamına gönder",
      onConfirm: async () => { await tgaSubmissionMutation.mutateAsync(snapshotId); },
    });
  };

  if (!property) return null;
  const forecast = forecastQuery.data;
  const occupancySummary = forecast ? getOccupancyForecastSummary(forecast.days) : null;
  const averageOccupancyTone = occupancySummary ? getOccupancyTone(occupancySummary.averageRate, occupancySummary.totalSellableRoomNights) : null;
  const selectedForecastDay = forecast?.days.find((day) => day.date === selectedForecastDate) ?? null;
  const openBalances = openBalancesQuery.data;
  const sourcePerformance = sourcePerformanceQuery.data;
  const sourceCancellationRate = sourcePerformance ? getSourcePerformanceRate(sourcePerformance.totals.cancelledCount, sourcePerformance.totals.bookingCount) : 0;
  const sourceNoShowRate = sourcePerformance ? getSourcePerformanceRate(sourcePerformance.totals.noShowCount, sourcePerformance.totals.bookingCount) : 0;
  const balanceView = getOpenBalancesView(openBalances?.items ?? [], balanceFilter, deferredBalanceSearch);
  const hasBalanceFilters = balanceFilter !== "all" || balanceSearch.trim().length > 0;
  const isRefreshing = activeReport === "occupancy" ? forecastQuery.isFetching : activeReport === "source-performance" ? sourcePerformanceQuery.isFetching : activeReport === "open-balances" ? openBalancesQuery.isFetching : tgaPreviewMutation.isPending;
  const refreshActiveReport = () => {
    if (activeReport === "occupancy") return forecastQuery.refetch();
    if (activeReport === "source-performance") return sourcePerformanceQuery.refetch();
    if (activeReport === "open-balances") return openBalancesQuery.refetch();
    return tgaPreviewMutation.reset();
  };
  const changeActiveReport = (report: ReportTab) => {
    setActiveReport(report);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${report}`);
  };

  return (
    <PageContainer className="pb-24 print:pb-0 lg:pb-0">
      <PageHeader className="mb-5" title="Raporlar" description="Doluluk, rezervasyon kaynakları ve açık bakiyeleri tek yerde inceleyin." icon={<ChartColumn size={21} />} actions={<div className="flex flex-wrap gap-2 print-hidden"><Button variant="secondary" onClick={() => window.print()}><Printer size={15} />Yazdır</Button><Button variant="secondary" loading={isRefreshing} onClick={refreshActiveReport}><RotateCcw size={15} />Yenile</Button></div>} />

      <div className="print-hidden mb-5 rounded-xl bg-slate-200/60 p-1">
        <div className="sm:hidden"><Select value={activeReport} options={reportSelectOptions} onValueChange={(report) => changeActiveReport(report as ReportTab)} ariaLabel="Rapor türü" className="border-0 bg-white shadow-sm" /></div>
        <div className="hidden grid-cols-4 gap-1 sm:grid" role="tablist" aria-label="Rapor türü">
          {visibleReportTabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={activeReport === tab.value} aria-controls={tab.value} onClick={() => changeActiveReport(tab.value)} className={cn("focus-ring flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition", activeReport === tab.value ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:bg-white/50 hover:text-slate-900")}><tab.icon size={16} className="shrink-0" /><span className="truncate">{tab.label}</span></button>)}
        </div>
      </div>

      {activeReport === "occupancy" && forecastQuery.isLoading && <LoadingState label="Doluluk görünümü hazırlanıyor…" />}
      {activeReport === "occupancy" && forecastQuery.error && <ErrorState message={<>Doluluk görünümü yüklenemedi: {forecastQuery.error.message}</>} onAction={() => forecastQuery.refetch()} />}

      {activeReport === "occupancy" && forecast && occupancySummary && averageOccupancyTone && <>
        <section id="occupancy" aria-labelledby="occupancy-forecast-title">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="occupancy-forecast-title" className="m-0 text-base font-semibold text-slate-900">{occupancyRangeDays} günlük beklenen doluluk</h2>
              <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Onaylı ve devam eden rezervasyonlara göre kapasite, talep seviyesi ve kalan oda sayısı.</p>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500" aria-label="Doluluk seviyeleri">
              <span><i className="mr-1 inline-block size-2 rounded-full bg-blue-500" />Düşük</span>
              <span><i className="mr-1 inline-block size-2 rounded-full bg-teal-500" />Dengeli</span>
              <span><i className="mr-1 inline-block size-2 rounded-full bg-amber-500" />Yüksek</span>
              <span><i className="mr-1 inline-block size-2 rounded-full bg-rose-500" />Dolu</span>
            </div>
          </div>

          <div className="print-hidden mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100/80 p-1.5" aria-label="Doluluk dönemi">
            <span className="px-2 text-xs font-medium text-slate-600">Görünüm aralığı</span>
            <div className="flex rounded-lg bg-white p-0.5 shadow-sm" role="group" aria-label="Gün aralığı seçin">
              {[7, 14, 30].map((days) => <button key={days} type="button" onClick={() => { setOccupancyRangeDays(days as OccupancyRangeDays); setSelectedForecastDate(null); }} className={cn("focus-ring rounded-md px-3 py-1.5 text-xs font-semibold transition", occupancyRangeDays === days ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")} aria-pressed={occupancyRangeDays === days}>{days} gün</button>)}
            </div>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article className={cn("rounded-xl p-4 shadow-sm", averageOccupancyTone.card)}>
              <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-xs font-medium text-slate-600"><ChartColumn size={15} />{occupancyRangeDays} günlük ortalama</span><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", averageOccupancyTone.badge)}>{averageOccupancyTone.label}</span></div>
              <strong className={cn("mt-3 block text-2xl font-semibold tabular-nums", averageOccupancyTone.value)}>%{rateFormatter.format(occupancySummary.averageRate)}</strong>
              <p className="mb-0 mt-1 text-[11px] text-slate-500">Toplam satılabilir oda-gece üzerinden</p>
            </article>
            <article className="rounded-xl bg-gradient-to-br from-violet-50 to-white p-4 shadow-sm">
              <span className="flex items-center gap-2 text-xs font-medium text-violet-700"><BedDouble size={15} />Rezerve oda-gece</span>
              <strong className="mt-3 block text-2xl font-semibold tabular-nums text-violet-950">{occupancySummary.totalReservedRoomNights}</strong>
              <p className="mb-0 mt-1 text-[11px] text-violet-700/80">{occupancySummary.totalSellableRoomNights} satılabilir oda-gecenin</p>
            </article>
            <article className="rounded-xl bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm">
              <span className="flex items-center gap-2 text-xs font-medium text-emerald-700"><DoorOpen size={15} />Kalan kapasite</span>
              <strong className="mt-3 block text-2xl font-semibold tabular-nums text-emerald-950">{occupancySummary.totalAvailableRoomNights}</strong>
              <p className="mb-0 mt-1 text-[11px] text-emerald-700/80">Önümüzdeki {occupancyRangeDays} günde müsait oda-gece</p>
            </article>
            <article className="rounded-xl bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm">
              <span className="flex items-center gap-2 text-xs font-medium text-amber-700"><CalendarDays size={15} />En yoğun gün</span>
              <strong className="mt-3 block text-lg font-semibold capitalize text-amber-950">{occupancySummary.busiestDay ? format(new Date(`${occupancySummary.busiestDay.date}T12:00:00`), "d MMMM EEEE", { locale: tr }) : "—"}</strong>
              <p className="mb-0 mt-1 text-[11px] text-amber-700/80">{occupancySummary.busiestDay ? `%${rateFormatter.format(occupancySummary.busiestDay.occupancyRate)} beklenen doluluk` : "Doluluk verisi bulunmuyor"}</p>
            </article>
          </div>

          <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-4", occupancyRangeDays === 7 ? "xl:grid-cols-7" : occupancyRangeDays === 14 ? "xl:grid-cols-7" : "xl:grid-cols-5")}>
            {forecast.days.map((day, index) => {
              const tone = getOccupancyTone(day.occupancyRate, day.sellableRooms);
              return <article key={day.date} className={cn("relative cursor-pointer overflow-hidden rounded-xl p-4 transition hover:-translate-y-0.5 hover:shadow-sm", tone.card, index === 0 && "ring-2 ring-teal-500/20")} onClick={() => setSelectedForecastDate((current) => current === day.date ? null : day.date)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedForecastDate((current) => current === day.date ? null : day.date); } }} role="button" tabIndex={0} aria-expanded={selectedForecastDate === day.date}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="m-0 text-xs font-medium capitalize text-slate-600">{format(new Date(`${day.date}T12:00:00`), "EEE", { locale: tr })}</p>
                    <p className="mb-0 mt-0.5 text-sm font-semibold text-slate-950">{format(new Date(`${day.date}T12:00:00`), "d MMM", { locale: tr })}</p>
                  </div>
                  {index === 0 && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-semibold text-white">Bugün</span>}
                </div>

                <div className="mt-4 flex items-end justify-between gap-2">
                  <strong className={cn("text-2xl font-semibold tabular-nums", tone.value)}>%{rateFormatter.format(day.occupancyRate)}</strong>
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", tone.badge)}>{tone.label}</span>
                </div>
                <div className={cn("mt-2 h-2 overflow-hidden rounded-full", tone.track)} role="progressbar" aria-label={`${day.date} beklenen doluluk`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={day.occupancyRate}>
                  <div className={cn("h-full rounded-full transition-[width]", tone.progress)} style={{ width: `${day.occupancyRate}%` }} />
                </div>
                <p className="mb-0 mt-2 min-h-4 text-[10px] font-medium leading-4 text-slate-500">{tone.description}</p>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-900/5 pt-3">
                  <div><span className="block text-[9px] font-medium uppercase tracking-wide text-slate-400">Rezerve</span><strong className="mt-0.5 block text-sm tabular-nums text-slate-800">{day.reservedRooms}</strong></div>
                  <div><span className="block text-[9px] font-medium uppercase tracking-wide text-slate-400">Müsait</span><strong className="mt-0.5 block text-sm tabular-nums text-slate-800">{day.availableRooms}</strong></div>
                </div>
                <p className="mb-0 mt-2 text-[10px] leading-4 text-slate-500">{day.sellableRooms} satılabilir oda{day.outOfServiceRooms > 0 && <span className="mt-1 block font-medium text-orange-700">{day.outOfServiceRooms} oda satış dışı</span>}</p>
              </article>;
            })}
          </div>
          <div className={cn("overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-out", selectedForecastDay ? "mt-3 max-h-96 opacity-100" : "max-h-0 opacity-0")} aria-hidden={!selectedForecastDay}>
            {selectedForecastDay && <aside className="rounded-xl bg-slate-900 p-4 text-white shadow-sm" aria-label="Günlük doluluk detay paneli">
              <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[11px] font-medium text-slate-300">Günlük detay</p><h3 className="m-0 mt-1 text-base font-semibold capitalize">{format(new Date(`${selectedForecastDay.date}T12:00:00`), "d MMMM EEEE", { locale: tr })}</h3></div><button type="button" onClick={() => setSelectedForecastDate(null)} className="focus-ring rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Detay panelini kapat"><X size={16} /></button></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3"><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Kapasite kullanımı</span><strong className="mt-1 block text-lg">%{rateFormatter.format(selectedForecastDay.occupancyRate)}</strong><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-teal-400" style={{ width: `${selectedForecastDay.occupancyRate}%` }} /></div></div><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Müsaitlik oranı</span><strong className="mt-1 block text-lg">%{rateFormatter.format(selectedForecastDay.sellableRooms > 0 ? (selectedForecastDay.availableRooms / selectedForecastDay.sellableRooms) * 100 : 0)}</strong><p className="mb-0 mt-1 text-[10px] text-slate-400">Satışa açık odalara göre</p></div><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Toplam kapasite</span><strong className="mt-1 block text-lg">{selectedForecastDay.sellableRooms + selectedForecastDay.outOfServiceRooms} oda</strong><p className="mb-0 mt-1 text-[10px] text-slate-400">{selectedForecastDay.sellableRooms} satışa açık · {selectedForecastDay.outOfServiceRooms} satış dışı</p></div></div>
              <div className="mt-4 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-3"><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Rezervasyon yoğunluğu</span><strong className="mt-1 block text-sm">{selectedForecastDay.reservedRooms === 0 ? "Rezervasyon yok" : `${selectedForecastDay.reservedRooms} / ${selectedForecastDay.sellableRooms} oda`}</strong></div><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Önerilen takip</span><strong className="mt-1 block text-sm">{selectedForecastDay.availableRooms === 0 && selectedForecastDay.sellableRooms > 0 ? "Son odaları takip edin" : selectedForecastDay.reservedRooms === 0 ? "Talep oluşturmayı düşünün" : "Müsaitliği izleyin"}</strong></div><div><span className="block text-[10px] uppercase tracking-wide text-slate-400">Hesaplama temeli</span><strong className="mt-1 block text-sm">Beklenen doluluk</strong><p className="mb-0 mt-1 text-[10px] text-slate-400">Onaylı ve devam eden rezervasyonlar</p></div></div>
            </aside>}
          </div>
        </section>
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-900"><Info className="mt-0.5 shrink-0 text-sky-600" size={14} /><p className="m-0"><strong>Nasıl okunur?</strong> Beklenen doluluk, henüz check-in yapılmamış onaylı rezervasyonları da içerir. Yüzde, o gün satışa açık odalar üzerinden hesaplanır; satış dışı odalar kapasiteye dahil edilmez. Takvimdeki günlük doluluk ise yalnızca gerçekleşen check-in’leri gösterir.</p></div>
      </>}

      {activeReport === "source-performance" && <section id="source-performance" aria-labelledby="source-performance-title">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="source-performance-title" className="m-0 text-base font-semibold text-slate-900">Rezervasyon kaynakları</h2><p className="mb-0 mt-1 text-xs text-slate-500">Planlanan giriş tarihine göre kaynak hacmi ve kayıp oranları.</p></div>
          <div className="print-hidden flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-40 lg:w-48"><label htmlFor="source-performance-from" className="text-xs font-medium text-slate-600">Giriş başlangıcı</label><DatePicker id="source-performance-from" value={sourceRange.from} maxDate={sourceRange.to} onValueChange={(from) => setSelectedSourceRange({ ...sourceRange, from })} showTodayShortcut={false} ariaLabel="Kaynak raporu giriş başlangıcı" className="mt-1 h-10 rounded-md px-2.5 text-xs lg:h-8 [&_svg]:size-3.5" /></div>
            <div className="sm:w-40 lg:w-48"><label htmlFor="source-performance-to" className="text-xs font-medium text-slate-600">Giriş bitişi</label><DatePicker id="source-performance-to" value={sourceRange.to} minDate={sourceRange.from} onValueChange={(to) => setSelectedSourceRange({ ...sourceRange, to })} showTodayShortcut={false} ariaLabel="Kaynak raporu giriş bitişi" className="mt-1 h-10 rounded-md px-2.5 text-xs lg:h-8 [&_svg]:size-3.5" /></div>
          </div>
        </div>
        {!sourceRangeIsValid && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Bitiş tarihi başlangıç tarihinden önce olamaz.</div>}
        {sourceRangeIsValid && sourcePerformanceQuery.isLoading && <LoadingState label="Kaynak performansı hazırlanıyor…" />}
        {sourcePerformanceQuery.error && <ErrorState message={<>Kaynak performansı yüklenemedi: {sourcePerformanceQuery.error.message}</>} onAction={() => sourcePerformanceQuery.refetch()} />}
        {sourcePerformance && <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <article className="flex min-h-32 flex-col rounded-xl bg-gradient-to-br from-blue-50 to-white p-4 shadow-sm">
              <p className="m-0 flex items-center gap-2 text-xs font-medium text-blue-700"><span className="grid size-7 place-items-center rounded-lg bg-blue-100"><Route size={14} /></span>Rezervasyon</p>
              <p className="mb-0 mt-3 text-2xl font-semibold tabular-nums text-blue-950">{sourcePerformance.totals.bookingCount}</p>
              <p className="mb-0 mt-auto pt-1 text-[11px] text-blue-700/80">Seçili dönemdeki toplam kayıt</p>
            </article>
            <article className="flex min-h-32 flex-col rounded-xl bg-gradient-to-br from-violet-50 to-white p-4 shadow-sm">
              <p className="m-0 flex items-center gap-2 text-xs font-medium text-violet-700"><span className="grid size-7 place-items-center rounded-lg bg-violet-100"><BedDouble size={14} /></span>Planlanan oda gecesi</p>
              <p className="mb-0 mt-3 text-2xl font-semibold tabular-nums text-violet-950">{sourcePerformance.totals.roomNightCount}</p>
              <p className="mb-0 mt-auto pt-1 text-[11px] text-violet-700/80">Tüm rezervasyon odaları × gece</p>
            </article>
            <article className={cn("flex min-h-32 flex-col rounded-xl p-4 shadow-sm", cancelledBookingStyles.panel)}>
              <p className={cn("m-0 flex items-center gap-2 text-xs font-medium", cancelledBookingStyles.text)}><span className="grid size-7 place-items-center rounded-lg bg-rose-100"><Ban size={14} /></span>İptal</p>
              <p className={cn("mb-0 mt-3 text-2xl font-semibold tabular-nums", cancelledBookingStyles.strongText)}>{sourcePerformance.totals.cancelledCount}</p>
              <p className={cn("mb-0 mt-auto pt-1 text-[11px]", cancelledBookingStyles.text)}>%{rateFormatter.format(sourceCancellationRate)} rezervasyon</p>
            </article>
            <article className="flex min-h-32 flex-col rounded-xl bg-gradient-to-br from-orange-50 to-white p-4 shadow-sm">
              <p className="m-0 flex items-center gap-2 text-xs font-medium text-orange-700"><span className="grid size-7 place-items-center rounded-lg bg-orange-100"><UserX size={14} /></span>Gelmedi</p>
              <p className="mb-0 mt-3 text-2xl font-semibold tabular-nums text-orange-950">{sourcePerformance.totals.noShowCount}</p>
              <p className="mb-0 mt-auto pt-1 text-[11px] text-orange-700">%{rateFormatter.format(sourceNoShowRate)} rezervasyon</p>
            </article>
            <article className="flex min-h-32 flex-col rounded-xl bg-gradient-to-br from-slate-100 to-white p-4 shadow-sm">
              <p className="m-0 flex items-center gap-2 text-xs font-medium text-slate-600"><span className="grid size-7 place-items-center rounded-lg bg-slate-200"><ChartColumn size={14} /></span>Toplam kayıp oranı</p>
              <p className="mb-0 mt-3 text-2xl font-semibold tabular-nums text-slate-950">%{rateFormatter.format(sourcePerformance.totals.lossRate)}</p>
              <div className="mt-auto pt-2">
                <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`İptal yüzde ${rateFormatter.format(sourceCancellationRate)}, gelmedi yüzde ${rateFormatter.format(sourceNoShowRate)}`}><span className="bg-rose-500" style={{ width: `${sourceCancellationRate}%` }} /><span className="bg-orange-500" style={{ width: `${sourceNoShowRate}%` }} /></div>
                <p className="mb-0 mt-1.5 text-[10px] text-slate-500"><span className="text-rose-700">İptal</span> + <span className="text-orange-700">gelmedi</span></p>
              </div>
            </article>
          </div>
          {sourcePerformance.sources.length > 0 ? <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="hidden w-full table-fixed border-collapse text-left lg:table">
              <thead><tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600"><th className="px-4 py-3">Kaynak</th><th className="px-4 py-3 text-right">Rezervasyon</th><th className="px-4 py-3 text-right">Oda gecesi</th><th className="px-4 py-3 text-right text-rose-700">İptal</th><th className="px-4 py-3 text-right text-orange-700">Gelmedi</th><th className="px-4 py-3 text-right">Toplam kayıp</th></tr></thead>
              <tbody>{sourcePerformance.sources.map((item) => <tr key={item.source} className="border-b border-slate-100 text-sm last:border-b-0"><td className="px-4 py-3 font-semibold text-slate-900">{getBookingSourceLabel(item.source)}</td><td className="px-4 py-3 text-right tabular-nums text-slate-700">{item.bookingCount}</td><td className="px-4 py-3 text-right tabular-nums text-slate-700">{item.roomNightCount}</td><td className={cn("px-4 py-3 text-right tabular-nums", cancelledBookingStyles.text)}>{item.cancelledCount} <span className="text-xs opacity-70">(%{rateFormatter.format(getSourcePerformanceRate(item.cancelledCount, item.bookingCount))})</span></td><td className="px-4 py-3 text-right tabular-nums text-orange-700">{item.noShowCount} <span className="text-xs opacity-70">(%{rateFormatter.format(getSourcePerformanceRate(item.noShowCount, item.bookingCount))})</span></td><td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">%{rateFormatter.format(item.lossRate)}</td></tr>)}</tbody>
            </table>
            <div className="divide-y divide-slate-100 lg:hidden">
              {sourcePerformance.sources.map((item) => <article key={item.source} className="p-4">
                <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-sm font-semibold text-slate-900">{getBookingSourceLabel(item.source)}</p><p className="mb-0 mt-1 text-xs text-slate-500">{item.bookingCount} rezervasyon · {item.roomNightCount} oda gecesi</p></div><div className="shrink-0 text-right"><span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">Toplam kayıp</span><strong className="mt-0.5 block text-sm tabular-nums text-slate-900">%{rateFormatter.format(item.lossRate)}</strong></div></div>
                <div className="mt-3 grid grid-cols-2 gap-2"><div className={cn("rounded-lg px-3 py-2", cancelledBookingStyles.panel)}><span className={cn("block text-[11px]", cancelledBookingStyles.text)}>İptal</span><strong className={cn("mt-0.5 block text-sm tabular-nums", cancelledBookingStyles.strongText)}>{item.cancelledCount} <span className={cn("text-xs font-normal", cancelledBookingStyles.text)}>(%{rateFormatter.format(getSourcePerformanceRate(item.cancelledCount, item.bookingCount))})</span></strong></div><div className="rounded-lg bg-orange-50 px-3 py-2"><span className="block text-[11px] text-orange-700">Gelmedi</span><strong className="mt-0.5 block text-sm tabular-nums text-orange-950">{item.noShowCount} <span className="text-xs font-normal text-orange-700">(%{rateFormatter.format(getSourcePerformanceRate(item.noShowCount, item.bookingCount))})</span></strong></div></div>
              </article>)}
            </div>
          </div> : <EmptyState className="p-8" title="Bu dönemde rezervasyon kaynağı bulunmuyor" description="Tarih aralığını değiştirerek farklı bir dönemi inceleyin." icon={<Route size={27} />} />}
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-100 px-4 py-3 text-xs leading-5 text-slate-600"><Info className="mt-0.5 shrink-0 text-slate-400" size={14} /><p className="m-0">Oda gecesi, rezervasyondaki tüm odaların planlanan konaklama süresidir; iptal ve gelmedi kayıtları da kaynak performansını doğru göstermek için hacme dahildir.</p></div>
        </>}
      </section>}

      {activeReport === "open-balances" && <section id="open-balances" className="scroll-mt-5" aria-labelledby="open-balances-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 id="open-balances-title" className="m-0 text-base font-semibold text-slate-900">Açık bakiyeler</h2><p className="mb-0 mt-1 text-xs text-slate-500">Tahsilat veya iade işlemi bekleyen açık folyolar.</p></div>
        </div>
        {openBalancesQuery.isLoading && <LoadingState label="Açık bakiyeler yükleniyor…" />}
        {openBalancesQuery.error && <ErrorState message={<>Açık bakiyeler yüklenemedi: {openBalancesQuery.error.message}</>} onAction={() => openBalancesQuery.refetch()} />}
        {openBalances && <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <article className="rounded-xl bg-orange-50 p-4 shadow-sm"><p className="m-0 flex items-center gap-1.5 text-xs font-medium text-orange-700"><ArrowDownToLine size={14} />Tahsil edilecek</p><p className="mb-0 mt-2 text-xl font-semibold tabular-nums text-orange-950">{formatReportMoney(openBalances.totalReceivableMinor, openBalances.currency)}</p><p className="mb-0 mt-1 text-xs text-orange-700">{openBalances.receivableCount} açık folyo</p></article>
            <article className="rounded-xl bg-slate-100 p-4 shadow-sm"><p className="m-0 flex items-center gap-1.5 text-xs font-medium text-slate-600"><ArrowUpFromLine size={14} />İade edilecek / fazla ödeme</p><p className="mb-0 mt-2 text-xl font-semibold tabular-nums text-slate-950">{formatReportMoney(openBalances.totalCreditMinor, openBalances.currency)}</p><p className="mb-0 mt-1 text-xs text-slate-600">{openBalances.creditCount} açık folyo</p></article>
          </div>
          <div className="print-hidden"><FilterToolbar
            options={[
              { value: "all", label: "Tümü", count: balanceView.counts.all },
              { value: "receivable", label: "Tahsil edilecek", count: balanceView.counts.receivable },
              { value: "credit", label: "İade edilecek", count: balanceView.counts.credit },
            ]}
            value={balanceFilter}
            onValueChange={setBalanceFilter}
            filterLabel="Açık bakiye filtresi"
            compactFilterLabel="Bakiyeler"
            countNoun="folyo"
            searchValue={balanceSearch}
            onSearchChange={setBalanceSearch}
            searchLabel="Açık bakiye ara"
            searchPlaceholder="Misafir, oda veya rezervasyon kodu"
          /></div>
          {balanceView.items.length > 0 ? <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {balanceView.items.map((item) => {
              const isReceivable = BigInt(item.balanceMinor) > 0n;
              return <article key={item.folioId} className="grid gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="truncate text-sm font-semibold text-slate-900">{item.primaryGuestName ?? "Misafir atanmamış"}</strong><span className={cn("rounded-md px-2 py-0.5 text-[10px] font-medium", bookingStatusStyles[item.bookingStatus].roomBadge)}>{openBalanceStatusLabels[item.bookingStatus]}</span></div><p className="mb-0 mt-1 truncate text-xs text-slate-500">Oda {item.roomNames.join(", ")} · {item.confirmationCode} · Çıkış {format(new Date(`${item.checkOut}T12:00:00`), "d MMM yyyy", { locale: tr })}</p></div>
                <div className="md:text-right"><span className={cn("block text-[11px] font-medium", isReceivable ? "text-orange-700" : "text-slate-500")}>{isReceivable ? "Tahsil edilecek" : "İade edilecek"}</span><strong className={cn("mt-0.5 block text-sm font-semibold tabular-nums", isReceivable ? "text-orange-950" : "text-slate-800")}>{formatReportMoney((isReceivable ? BigInt(item.balanceMinor) : -BigInt(item.balanceMinor)).toString(), openBalances.currency)}</strong></div>
                <span className="print-hidden"><Button size="sm" variant="ghost" loading={selectedBookingId === item.bookingId && bookingQuery.isLoading} onClick={() => setSelectedBookingId(item.bookingId)}>Detay <ChevronRight size={14} /></Button></span>
              </article>;
            })}
          </div> : <EmptyState className="mt-3 p-8" title={hasBalanceFilters ? "Filtrelerle eşleşen açık bakiye yok" : "Açık bakiye bulunmuyor"} description={hasBalanceFilters ? "Aramayı veya bakiye filtresini temizleyerek tüm folyoları görün." : "Tahsilat ya da iade bekleyen folyolar burada görünecek."} icon={<WalletCards size={27} />} actions={hasBalanceFilters ? <Button size="sm" variant="secondary" onClick={() => { setBalanceFilter("all"); setBalanceSearch(""); }}>Filtreleri temizle</Button> : undefined} />}
        </>}
      </section>}
      {activeReport === "tga-monthly" && <section id="tga-monthly" className="scroll-mt-5" aria-labelledby="tga-monthly-title">
        <div className="mb-3"><h2 id="tga-monthly-title" className="m-0 text-base font-semibold text-slate-900">TGA aylık rapor taslağı</h2><p className="mb-0 mt-1 text-xs text-slate-500">Gerçekleşen konaklamalardan toplulaştırılmış aylık önizleme.</p></div>
        <div className="mb-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"><strong>Bu yalnız taslaktır; TGA’ya veri gönderilmedi.</strong></div>
        <form className="print-hidden mb-4 rounded-xl bg-white p-4 shadow-sm" onSubmit={(event) => { event.preventDefault(); void tgaPreviewMutation.mutateAsync(); }}>
          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <div className="text-xs font-medium text-slate-600"><label htmlFor="tga-report-month">Rapor ayı</label><DatePicker id="tga-report-month" value={`${tgaMonth}-01`} selectionMode="month" onValueChange={(date) => setTgaMonth(date.slice(0, 7))} showTodayShortcut={false} ariaLabel="TGA rapor ayı seç" className="mt-1" /></div>
            <label className="text-xs font-medium text-slate-600">Aylık açık gün sayısı<input type="number" min="0" step="1" value={tgaOpenDays} onChange={(event) => setTgaOpenDays(event.target.value)} required className="mt-1 block h-10 w-full rounded-md border border-slate-200 px-2.5 text-sm text-slate-900" /></label>
            <label className="text-xs font-medium text-slate-600">Ortalama net EUR fiyatı{parsedTgaOpenDays !== null && parsedTgaOpenDays > 0 && <span className="text-red-600"> *</span>}<input type="number" min="0" step="0.01" value={tgaPrice} onChange={(event) => setTgaPrice(event.target.value)} required={parsedTgaOpenDays !== null && parsedTgaOpenDays > 0} className="mt-1 block h-10 w-full rounded-md border border-slate-200 px-2.5 text-sm text-slate-900" /></label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2"><Button type="submit" disabled={!tgaOpenDaysIsValid} loading={tgaPreviewMutation.isPending}>Taslağı oluştur</Button>{tgaPreviewMutation.data?.status === "ready" && <Button type="button" variant="secondary" disabled={tgaPreviewInputKey !== JSON.stringify({ propertyId: property.id, reportMonth: tgaMonth, openDays: parsedTgaOpenDays, averageNetEurPrice: parsedTgaOpenDays === 0 ? undefined : (tgaPrice === "" ? undefined : Number(tgaPrice)) })} loading={tgaSnapshotMutation.isPending} onClick={() => void tgaSnapshotMutation.mutateAsync()}>Taslağı kaydet</Button>}</div>
        </form>
        {tgaPreviewMutation.error && <ErrorState message={<>TGA taslağı oluşturulamadı: {tgaPreviewMutation.error.message}</>} onAction={() => void tgaPreviewMutation.mutateAsync()} />}
        {tgaSnapshotMutation.error && <ErrorState message={<>TGA taslağı kaydedilemedi: {tgaSnapshotMutation.error.message}</>} onAction={() => void tgaSnapshotMutation.mutateAsync()} />}
        {tgaSnapshotMutation.data && <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">Taslak kaydedildi, TGA’ya gönderilmedi.</div>}
        {tgaPreviewMutation.data && <div className="space-y-3">
          {tgaPreviewMutation.data.status === "blocked" ? <div className="rounded-xl border border-orange-200 bg-orange-50 p-4"><h3 className="m-0 text-sm font-semibold text-orange-950">Taslak hazır değil</h3><ul className="mb-0 mt-2 space-y-1 text-sm text-orange-900">{tgaPreviewMutation.data.blockers.map((item, index) => <li key={`${item.code}-${index}`}>{item.message}</li>)}</ul>{tgaPreviewMutation.data.blockers.some((item) => item.code.startsWith("TGA_CONFIG")) && <p className="mb-0 mt-3 text-xs text-orange-800">{role === "owner" ? <Link className="font-semibold underline" to="/settings/properties">TGA tesis ayarlarını açın.</Link> : "TGA tesis ayarlarının tamamlanması için işletme sahibinden yardım isteyin."}</p>}</div> : <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900"><strong>TGA taslağı hazır.</strong> Dış kuruma gönderim yapılmadı.</div>}
          <div className="grid gap-3 sm:grid-cols-3"><article className="rounded-xl bg-white p-4 shadow-sm"><span className="text-xs text-slate-500">Tamamlanan konaklama</span><strong className="mt-1 block text-xl">{tgaPreviewMutation.data.sourceSummary.completedStayCount}</strong></article><article className="rounded-xl bg-white p-4 shadow-sm"><span className="text-xs text-slate-500">Fiilî oda segmenti</span><strong className="mt-1 block text-xl">{tgaPreviewMutation.data.sourceSummary.roomSegmentCount}</strong></article><article className="rounded-xl bg-white p-4 shadow-sm"><span className="text-xs text-slate-500">Fiilî misafir segmenti</span><strong className="mt-1 block text-xl">{tgaPreviewMutation.data.sourceSummary.guestSegmentCount}</strong></article></div>
          {tgaPreviewMutation.data.payload && <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold">Kapasite ve ülke kırılımı</div><div className="grid gap-2 p-4 text-sm text-slate-700 sm:grid-cols-2 lg:grid-cols-4"><span>Oda: <strong>{tgaPreviewMutation.data.payload.oda_sayisi}</strong></span><span>Yatak: <strong>{tgaPreviewMutation.data.payload.yatak_sayisi}</strong></span><span>Açık gün: <strong>{tgaPreviewMutation.data.payload.tesisin_aylik_acik_oldugu_gun_sayisi}</strong></span><span>Ort. net EUR: <strong>{tgaPreviewMutation.data.payload.aylik_ortalama_fiyat ?? "—"}</strong></span></div><div className="divide-y divide-slate-100">{tgaPreviewMutation.data.payload.data.map((country) => <div key={country.iso_kodu} className="grid grid-cols-2 gap-2 px-4 py-3 text-xs text-slate-600 sm:grid-cols-4"><strong className="text-slate-900">{country.iso_kodu}</strong><span>Giriş: {country.haftaici_toplam_giris_yapan_misafir + country.haftasonu_toplam_giris_yapan_misafir}</span><span>Geceleme: {country.haftaici_toplam_geceleme + country.haftasonu_toplam_geceleme}</span><span>Oda-gece: {country.haftaici_toplam_satilan_oda_gece + country.haftasonu_toplam_satilan_oda_gece}</span></div>)}</div></div>}
        </div>}
        <section className="mt-4 rounded-xl bg-white p-4 shadow-sm" aria-labelledby="tga-saved-snapshots-title">
          <div className="mb-3 flex items-center justify-between gap-3"><div><h3 id="tga-saved-snapshots-title" className="m-0 text-sm font-semibold text-slate-900">Kaydedilmiş taslaklar</h3><p className="mb-0 mt-1 text-xs text-slate-500">Seçili tesis ve rapor ayına ait sürümler.</p></div>{tgaSnapshotsQuery.isFetching && <span className="text-xs text-slate-500">Yükleniyor…</span>}</div>
          {tgaSnapshotsQuery.error && <ErrorState message={<>Kaydedilmiş taslaklar yüklenemedi: {tgaSnapshotsQuery.error.message}</>} onAction={() => tgaSnapshotsQuery.refetch()} />}
          {!tgaSnapshotsQuery.isLoading && !tgaSnapshotsQuery.error && (tgaSnapshotsQuery.data?.length ?? 0) === 0 && <EmptyState className="p-5" title="Bu ay için kaydedilmiş taslak yok" description="Hazır bir önizlemeyi kaydederek aylık geçmiş oluşturmaya başlayın." icon={<BedDouble size={24} />} />}
          <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"><span className="mr-2 inline-flex rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">TEST</span>{tgaIntegrationStatusQuery.data?.testConfigured ? "TGA test ortamı yapılandırıldı." : "Bu tesis için test API anahtarı tanımlı değil."}</div>
          <div className="space-y-2">{tgaSnapshotsQuery.data?.map((snapshot) => <details key={snapshot.id} className="rounded-lg border border-slate-200"><summary className="cursor-pointer list-none px-3 py-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold text-slate-900">Sürüm {snapshot.revision}</span><span className="text-xs text-slate-500">{format(new Date(snapshot.createdAt), "d MMM yyyy HH:mm", { locale: tr })} · {snapshot.createdByName}</span></div><p className="mb-0 mt-1 text-xs text-slate-500">{snapshot.sourceSummary.completedStayCount} konaklama · {snapshot.sourceSummary.roomSegmentCount} oda segmenti · {snapshot.sourceSummary.guestSegmentCount} misafir segmenti</p></summary><div className="grid gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-700 sm:grid-cols-4"><span>Açık gün: <strong>{snapshot.openDays}</strong></span><span>Ort. net EUR: <strong>{snapshot.averageNetEurPrice ?? "—"}</strong></span><span>Oda: <strong>{snapshot.payload.oda_sayisi}</strong></span><span>Yatak: <strong>{snapshot.payload.yatak_sayisi}</strong></span></div>{snapshot.payload.data.length > 0 && <div className="divide-y border-t border-slate-100 text-xs text-slate-600">{snapshot.payload.data.map((country) => <div key={country.iso_kodu} className="grid grid-cols-2 gap-2 px-3 py-2 sm:grid-cols-4"><strong className="text-slate-900">{country.iso_kodu}</strong><span>Giriş: {country.haftaici_toplam_giris_yapan_misafir + country.haftasonu_toplam_giris_yapan_misafir}</span><span>Geceleme: {country.haftaici_toplam_geceleme + country.haftasonu_toplam_geceleme}</span><span>Oda-gece: {country.haftaici_toplam_satilan_oda_gece + country.haftasonu_toplam_satilan_oda_gece}</span></div>)}</div>}<div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-3 py-3"><span className="mr-auto inline-flex rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">TEST</span><Button size="sm" variant="secondary" disabled={!tgaIntegrationStatusQuery.data?.testConfigured || tgaSubmissionMutation.isPending} loading={tgaSubmissionMutation.isPending && tgaSubmissionMutation.variables === snapshot.id} onClick={() => void submitTgaSnapshot(snapshot.id)}>TGA test ortamına gönder</Button>{!tgaIntegrationStatusQuery.data?.testConfigured && <span className="basis-full text-xs text-amber-700">Test API anahtarı sunucuda tanımlı değil.</span>}</div>{selectedTgaSnapshotId === snapshot.id && tgaSubmissionsQuery.data && <div className="border-t border-slate-100 px-3 py-3 text-xs text-slate-600"><strong className="text-slate-900">Gönderim geçmişi</strong>{tgaSubmissionsQuery.data.map((submission) => <div key={submission.id} className="mt-2 rounded border border-slate-100 p-2"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium text-slate-900">{submission.status}</span><span>{format(new Date(submission.startedAt), "d MMM yyyy HH:mm", { locale: tr })} · {submission.createdByName}</span></div><div>{submission.requestId ? `Request ID: ${submission.requestId}` : "Request ID yok"}{submission.apiVersion ? ` · API ${submission.apiVersion}` : ""}</div>{submission.message && <div>{submission.message}</div>}{submission.errors.length > 0 && <div className="text-red-700">Hatalar: {submission.errors.map((error) => String(error)).join(", ")}</div>}</div>)}</div>}</details>)}</div>
        </section>
      </section>}
      {bookingQuery.error && <ErrorState className="mt-3" message={<>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</>} onAction={() => bookingQuery.refetch()} />}
      <ReservationDrawer booking={bookingQuery.data ?? null} selection={null} rooms={roomsQuery.data ?? []} open={Boolean(selectedBookingId && bookingQuery.data)} onOpenChange={(open) => { if (!open) setSelectedBookingId(null); }} />
    </PageContainer>
  );
}
