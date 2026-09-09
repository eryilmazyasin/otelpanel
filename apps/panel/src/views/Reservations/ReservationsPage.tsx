import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Mail, MessageSquareText, Phone, Plus, TriangleAlert, UsersRound, X } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import type { BookingStatus, ReservationListItem, ReservationListResponse, ReservationListSort, ReservationListSource, ReservationListStatus, UpcomingBookingSummary } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { Select } from "../../components/ui/Select.js";
import { ApiClientError, apiRequest } from "../../lib/api.js";
import { bookingSourceOptions, getBookingSourceLabel } from "../../lib/bookingSource.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingStatusStyles } from "../Calendar/bookingStatusStyles.js";
import type { ReservationListUrlPatch } from "./Reservations.types.js";
import { createReservationListSearchParams, resolveReservationListUrlState } from "./reservationListUrlState.js";

const pageSize = 25;
const filterLabels: Record<ReservationListStatus, string> = {
  all: "Tümü",
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
};
const statusLabels: Record<BookingStatus, string> = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
};
const sortOptions = [
  { value: "created_desc", label: "Oluşturulma · Yeniden eskiye" },
  { value: "created_asc", label: "Oluşturulma · Eskiden yeniye" },
  { value: "check_in_asc", label: "Giriş · Eskiden yeniye" },
  { value: "check_in_desc", label: "Giriş · Yeniden eskiye" },
  { value: "check_out_asc", label: "Çıkış · Eskiden yeniye" },
  { value: "check_out_desc", label: "Çıkış · Yeniden eskiye" },
] satisfies Array<{ value: ReservationListSort; label: string }>;
const sourceFilterOptions = [
  { value: "all", label: "Tüm kaynaklar" },
  ...bookingSourceOptions,
] satisfies Array<{ value: ReservationListSource; label: string }>;
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export function ReservationsPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id) ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailOpenError, setDetailOpenError] = useState<string | null>(null);
  const urlState = resolveReservationListUrlState(searchParams);
  const { search, status, source, sort, from, to, arrivalFrom, arrivalTo, departureFrom, departureTo, page, bookingId } = urlState;
  const canonicalSearch = createReservationListSearchParams(urlState).toString();
  const deferredSearch = useDeferredValue(search.trim());
  const reservationsQuery = useQuery({
    queryKey: ["bookings", "search", propertyId, deferredSearch, status, source, sort, from, to, arrivalFrom, arrivalTo, departureFrom, departureTo, page],
    queryFn: () => {
      const params = new URLSearchParams({
        propertyId,
        search: deferredSearch,
        status,
        source,
        sort,
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (arrivalFrom) params.set("arrivalFrom", arrivalFrom);
      if (arrivalTo) params.set("arrivalTo", arrivalTo);
      if (departureFrom) params.set("departureFrom", departureFrom);
      if (departureTo) params.set("departureTo", departureTo);
      return apiRequest<ReservationListResponse>(`/bookings/search?${params.toString()}`);
    },
    enabled: Boolean(propertyId),
  });
  const upcomingSummaryQuery = useQuery({
    queryKey: ["bookings", "upcoming-summary", propertyId],
    queryFn: () => apiRequest<UpcomingBookingSummary>(`/bookings/upcoming-summary?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const bookingQuery = useQuery({
    queryKey: ["booking", bookingId],
    queryFn: () => apiRequest<Booking>(`/bookings/${bookingId}`),
    enabled: Boolean(bookingId),
    staleTime: 0,
  });
  const result = reservationsQuery.data;
  const items = result?.items ?? [];
  const upcomingSummary = upcomingSummaryQuery.data;
  const sevenDayArrivalCount = upcomingSummary?.days.reduce((total, day) => total + day.bookingCount, 0) ?? 0;
  const sevenDayDepartureRoomCount = upcomingSummary?.days.reduce((total, day) => total + day.departureRoomCount, 0) ?? 0;
  const sevenDayArrivalEnd = upcomingSummary?.days[6]?.date ?? "";
  const hasActiveFilters = Boolean(search || status !== "all" || source !== "all" || sort !== "created_desc" || from || to || arrivalFrom || arrivalTo || departureFrom || departureTo);
  const selectedSortLabel = sortOptions.find((option) => option.value === sort)?.label;
  useEffect(() => {
    if (canonicalSearch !== searchParams.toString()) setSearchParams(new URLSearchParams(canonicalSearch), { replace: true });
  }, [canonicalSearch, searchParams, setSearchParams]);
  useEffect(() => {
    if (!result || page === 1 || (page - 1) * pageSize < result.total) return;
    setSearchParams(createReservationListSearchParams({ ...urlState, page: Math.max(1, Math.ceil(result.total / pageSize)) }), { replace: true });
  }, [page, result, setSearchParams, urlState]);
  useEffect(() => {
    if (!bookingId) return;
    setDetailOpenError(null);
  }, [bookingId]);
  useEffect(() => {
    if (!bookingId || !(bookingQuery.error instanceof ApiClientError) || ![403, 404].includes(bookingQuery.error.status)) return;
    setDetailOpenError("Rezervasyon bulunamadı veya bu kaydı görüntüleme yetkiniz yok.");
    setSearchParams(createReservationListSearchParams({ ...urlState, bookingId: null }), { replace: true });
  }, [bookingId, bookingQuery.error, setSearchParams, urlState]);
  const updateUrlState = (patch: ReservationListUrlPatch, replace = false) => {
    setSearchParams(createReservationListSearchParams({ ...urlState, ...patch }), { replace });
  };
  const changeStatus = (value: ReservationListStatus) => updateUrlState({ status: value, page: 1 });
  const changeSource = (value: string) => updateUrlState({ source: value as ReservationListSource, page: 1 });
  const changeSort = (value: string) => updateUrlState({ sort: value as ReservationListSort, page: 1 });
  const changeSearch = (value: string) => updateUrlState({ search: value, page: 1 }, true);
  const changeFrom = (value: string) => updateUrlState({ from: value, to: to && to < value ? value : to, page: 1 });
  const changeTo = (value: string) => updateUrlState({ to: value, from: from && from > value ? value : from, page: 1 });
  const clearFilters = () => updateUrlState({ search: "", status: "all", source: "all", sort: "created_desc", from: "", to: "", arrivalFrom: "", arrivalTo: "", departureFrom: "", departureTo: "", page: 1 });
  const filterByArrivalRange = (nextArrivalFrom: string, nextArrivalTo: string) => updateUrlState({
    search: "",
    status: "confirmed",
    source: "all",
    sort: "check_in_asc",
    from: "",
    to: "",
    arrivalFrom: nextArrivalFrom,
    arrivalTo: nextArrivalTo,
    departureFrom: "",
    departureTo: "",
    page: 1,
    bookingId: null,
  });
  const filterByDepartureRange = (nextDepartureFrom: string, nextDepartureTo: string) => updateUrlState({
    search: "",
    status: "all",
    source: "all",
    sort: "check_out_asc",
    from: "",
    to: "",
    arrivalFrom: "",
    arrivalTo: "",
    departureFrom: nextDepartureFrom,
    departureTo: nextDepartureTo,
    page: 1,
    bookingId: null,
  });
  const openBooking = (booking: ReservationListItem) => {
    setCreateOpen(false);
    setDetailOpenError(null);
    updateUrlState({ bookingId: booking.id });
  };
  const closeDrawer = (nextOpen: boolean) => {
    if (nextOpen) return;
    setCreateOpen(false);
    if (bookingId) updateUrlState({ bookingId: null }, true);
  };

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><ClipboardList size={21} /></span>
          <div><p className="mb-1 text-sm font-medium text-teal-700">Rezervasyon yönetimi</p><h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Rezervasyonlar</h1><p className="mb-0 mt-2 text-sm text-slate-500">Geçmiş ve gelecek tüm rezervasyonları arayın, filtreleyin ve inceleyin.</p></div>
        </div>
        <div className="flex gap-2">
          <Link to="/calendar" className="focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><CalendarDays size={15} /> Takvime git</Link>
          <Button onClick={() => { if (bookingId) updateUrlState({ bookingId: null }, true); setDetailOpenError(null); setCreateOpen(true); }}><Plus size={15} /> Yeni rezervasyon</Button>
        </div>
      </div>

      <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="upcoming-reservations-title">
        <div className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-700"><CalendarClock size={18} /></span><div><h2 id="upcoming-reservations-title" className="m-0 text-sm font-semibold text-slate-900">Yaklaşan rezervasyonlar</h2><p className="mb-0 mt-0.5 text-xs text-slate-500">Planlanan giriş tarihine göre rezervasyon adedi</p></div></div>
        {upcomingSummaryQuery.isLoading && <p className="mb-0 mt-4 text-sm text-slate-500">Yaklaşan rezervasyonlar yükleniyor…</p>}
        {upcomingSummaryQuery.error && <p className="mb-0 mt-4 text-sm text-red-600">Yaklaşan rezervasyon özeti yüklenemedi.</p>}
        {upcomingSummary && <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <button type="button" disabled={(upcomingSummary.days[0]?.bookingCount ?? 0) === 0} onClick={() => filterByArrivalRange(upcomingSummary.businessDate, upcomingSummary.businessDate)} className={cn("focus-ring rounded-lg border border-teal-100 bg-teal-50 px-3 py-2.5 text-left transition hover:border-teal-300 hover:bg-teal-100/70 disabled:cursor-default disabled:opacity-60 disabled:hover:border-teal-100 disabled:hover:bg-teal-50", arrivalFrom === upcomingSummary.businessDate && arrivalTo === upcomingSummary.businessDate && "ring-2 ring-teal-500 ring-offset-1")}><span className="block text-xs font-medium text-teal-700">Bugün giriş</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{upcomingSummary.days[0]?.bookingCount ?? 0}</strong><span className="text-[11px] text-slate-500">{formatDate(upcomingSummary.businessDate)}</span></button>
          <button type="button" disabled={(upcomingSummary.days[1]?.bookingCount ?? 0) === 0} onClick={() => { const tomorrow = upcomingSummary.days[1]?.date; if (tomorrow) filterByArrivalRange(tomorrow, tomorrow); }} className={cn("focus-ring rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-100/70 disabled:cursor-default disabled:opacity-60 disabled:hover:border-indigo-100 disabled:hover:bg-indigo-50", Boolean(upcomingSummary.days[1] && arrivalFrom === upcomingSummary.days[1].date && arrivalTo === upcomingSummary.days[1].date) && "ring-2 ring-indigo-500 ring-offset-1")}><span className="block text-xs font-medium text-indigo-700">Yarın giriş</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{upcomingSummary.days[1]?.bookingCount ?? 0}</strong><span className="text-[11px] text-slate-500">{upcomingSummary.days[1] ? formatDate(upcomingSummary.days[1].date) : "—"}</span></button>
          <button type="button" disabled={sevenDayArrivalCount === 0 || !sevenDayArrivalEnd} onClick={() => filterByArrivalRange(upcomingSummary.businessDate, sevenDayArrivalEnd)} className={cn("focus-ring rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 disabled:hover:border-slate-200 disabled:hover:bg-slate-50", arrivalFrom === upcomingSummary.businessDate && arrivalTo === sevenDayArrivalEnd && "ring-2 ring-slate-500 ring-offset-1")}><span className="block text-xs font-medium text-slate-600">7 günlük toplam</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{sevenDayArrivalCount}</strong><span className="text-[11px] text-slate-500">Bugün dahil</span></button>
        </div>}
        {upcomingSummary && <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-amber-50 text-amber-700"><BedDouble size={16} /></span><div><h3 className="m-0 text-sm font-semibold text-slate-900">Yaklaşan oda dönüşü</h3><p className="mb-0 mt-0.5 text-xs text-slate-500">Planlanan çıkışlara göre hazırlanacak oda yükü</p></div></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <button type="button" disabled={(upcomingSummary.days[0]?.departureRoomCount ?? 0) === 0} onClick={() => filterByDepartureRange(upcomingSummary.businessDate, upcomingSummary.businessDate)} className={cn("focus-ring rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-left transition hover:border-amber-300 hover:bg-amber-100/70 disabled:cursor-default disabled:opacity-60 disabled:hover:border-amber-100 disabled:hover:bg-amber-50", departureFrom === upcomingSummary.businessDate && departureTo === upcomingSummary.businessDate && "ring-2 ring-amber-500 ring-offset-1")}><span className="block text-xs font-medium text-amber-700">Bugün çıkacak</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{upcomingSummary.days[0]?.departureRoomCount ?? 0} oda</strong><span className="text-[11px] text-slate-500">{upcomingSummary.days[0]?.departureBookingCount ?? 0} rezervasyon</span></button>
            <button type="button" disabled={(upcomingSummary.days[1]?.departureRoomCount ?? 0) === 0} onClick={() => { const tomorrow = upcomingSummary.days[1]?.date; if (tomorrow) filterByDepartureRange(tomorrow, tomorrow); }} className={cn("focus-ring rounded-lg border border-orange-100 bg-orange-50 px-3 py-2.5 text-left transition hover:border-orange-300 hover:bg-orange-100/70 disabled:cursor-default disabled:opacity-60 disabled:hover:border-orange-100 disabled:hover:bg-orange-50", Boolean(upcomingSummary.days[1] && departureFrom === upcomingSummary.days[1].date && departureTo === upcomingSummary.days[1].date) && "ring-2 ring-orange-500 ring-offset-1")}><span className="block text-xs font-medium text-orange-700">Yarın çıkacak</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{upcomingSummary.days[1]?.departureRoomCount ?? 0} oda</strong><span className="text-[11px] text-slate-500">{upcomingSummary.days[1]?.departureBookingCount ?? 0} rezervasyon</span></button>
            <button type="button" disabled={sevenDayDepartureRoomCount === 0 || !sevenDayArrivalEnd} onClick={() => filterByDepartureRange(upcomingSummary.businessDate, sevenDayArrivalEnd)} className={cn("focus-ring rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 disabled:hover:border-slate-200 disabled:hover:bg-slate-50", departureFrom === upcomingSummary.businessDate && departureTo === sevenDayArrivalEnd && "ring-2 ring-slate-500 ring-offset-1")}><span className="block text-xs font-medium text-slate-600">7 günlük çıkış</span><strong className="mt-1 block text-xl font-semibold tabular-nums text-slate-900">{sevenDayDepartureRoomCount} oda</strong><span className="text-[11px] text-slate-500">{upcomingSummary.sevenDayDepartureBookingCount} rezervasyon · bugün dahil</span></button>
          </div>
        </div>}
      </section>

      <div className="mb-3">
        <FilterToolbar
          options={(Object.keys(filterLabels) as ReservationListStatus[]).map((item) => ({ value: item, label: filterLabels[item], count: result?.counts[item] ?? 0 }))}
          value={status}
          onValueChange={changeStatus}
          searchValue={search}
          onSearchChange={changeSearch}
          searchLabel="Rezervasyon ara"
          searchPlaceholder="Misafir, iletişim, oda, kod veya not"
        />
      </div>
      <div className="mb-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full sm:w-48"><label htmlFor="reservation-filter-from" className="text-xs font-medium text-slate-600">Konaklama başlangıcı</label><DatePicker id="reservation-filter-from" value={from} onValueChange={changeFrom} placeholder="Başlangıç seçin" ariaLabel="Konaklama başlangıç tarihi" className="mt-1 h-8 rounded-md px-2.5 text-xs [&_svg]:size-3.5" /></div>
        <div className="w-full sm:w-48"><label htmlFor="reservation-filter-to" className="text-xs font-medium text-slate-600">Konaklama bitişi</label><DatePicker id="reservation-filter-to" value={to} onValueChange={changeTo} placeholder="Bitiş seçin" ariaLabel="Konaklama bitiş tarihi" className="mt-1 h-8 rounded-md px-2.5 text-xs [&_svg]:size-3.5" /></div>
        <div className="w-full sm:w-48"><label htmlFor="reservation-source-filter" className="text-xs font-medium text-slate-600">Rezervasyon kaynağı</label><Select id="reservation-source-filter" value={source} onValueChange={changeSource} options={sourceFilterOptions} ariaLabel="Rezervasyon kaynağı filtresi" size="sm" className="mt-1" /></div>
        <div className="w-full sm:w-64"><label htmlFor="reservation-sort" className="text-xs font-medium text-slate-600">Sıralama</label><Select id="reservation-sort" value={sort} onValueChange={changeSort} options={sortOptions} ariaLabel="Rezervasyon sıralaması" size="sm" className="mt-1 [&>span]:truncate" /></div>
      </div>
      {hasActiveFilters && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Aktif filtreler</span>
          {search && <button type="button" onClick={() => changeSearch("")} className="focus-ring inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Arama filtresini kaldır"><span className="truncate">Arama: {search}</span><X size={12} className="shrink-0 text-slate-400" /></button>}
          {status !== "all" && <button type="button" onClick={() => changeStatus("all")} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Durum filtresini kaldır"><span>Durum: {filterLabels[status]}</span><X size={12} className="text-slate-400" /></button>}
          {source !== "all" && <button type="button" onClick={() => changeSource("all")} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Kaynak filtresini kaldır"><span>Kaynak: {getBookingSourceLabel(source)}</span><X size={12} className="text-slate-400" /></button>}
          {from && <button type="button" onClick={() => updateUrlState({ from: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Başlangıç tarihi filtresini kaldır"><span>Başlangıç: {formatDate(from)}</span><X size={12} className="text-slate-400" /></button>}
          {to && <button type="button" onClick={() => updateUrlState({ to: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Bitiş tarihi filtresini kaldır"><span>Bitiş: {formatDate(to)}</span><X size={12} className="text-slate-400" /></button>}
          {(arrivalFrom || arrivalTo) && <button type="button" onClick={() => updateUrlState({ arrivalFrom: "", arrivalTo: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Planlanan giriş filtresini kaldır"><span>Planlanan giriş: {arrivalFrom && arrivalTo && arrivalFrom !== arrivalTo ? `${formatDate(arrivalFrom)} – ${formatDate(arrivalTo)}` : formatDate(arrivalFrom || arrivalTo)}</span><X size={12} className="text-slate-400" /></button>}
          {(departureFrom || departureTo) && <button type="button" onClick={() => updateUrlState({ departureFrom: "", departureTo: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Planlanan çıkış filtresini kaldır"><span>Planlanan çıkış: {departureFrom && departureTo && departureFrom !== departureTo ? `${formatDate(departureFrom)} – ${formatDate(departureTo)}` : formatDate(departureFrom || departureTo)}</span><X size={12} className="text-slate-400" /></button>}
          {sort !== "created_desc" && <button type="button" onClick={() => changeSort("created_desc")} className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-2.5 pr-2 text-xs text-slate-700 hover:border-slate-300" aria-label="Sıralama seçimini sıfırla"><span>Sıralama: {selectedSortLabel}</span><X size={12} className="text-slate-400" /></button>}
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>Tümünü temizle</Button>
      </div>}

      {reservationsQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Rezervasyonlar yükleniyor…</div>}
      {reservationsQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{reservationsQuery.error.message}</div>}
      {detailOpenError && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{detailOpenError}</span><Button size="sm" variant="secondary" onClick={() => setDetailOpenError(null)}>Kapat</Button></div>}
      {bookingQuery.error && !detailOpenError && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => bookingQuery.refetch()}>Tekrar dene</Button></div>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length > 0 && <>
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full border-collapse text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-4 py-3">Misafir</th><th className="px-4 py-3">Konaklama</th><th className="px-4 py-3">Kaynak</th><th className="px-4 py-3">Durum</th><th className="px-4 py-3">Rezervasyon kodu</th><th className="w-12 px-4 py-3"><span className="sr-only">Detay</span></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((booking) => {
                const isOpening = bookingId === booking.id && bookingQuery.isLoading;
                return <tr key={booking.id} tabIndex={0} onClick={() => openBooking(booking)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") openBooking(booking); }} className="cursor-pointer text-sm transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none">
                  <td className="px-4 py-3"><strong className="block font-medium text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 flex items-center gap-1 text-xs text-slate-400"><UsersRound size={12} />{booking.guestCount} konaklayan</span>{booking.primaryGuestPhone && <span className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Phone size={12} />{booking.primaryGuestPhone}</span>}{booking.primaryGuestEmail && <span className="mt-1 flex max-w-56 items-center gap-1 text-xs text-slate-500"><Mail size={12} className="shrink-0" /><span className="truncate">{booking.primaryGuestEmail}</span></span>}{booking.notes && <span className={cn("mt-2 flex max-w-64 items-center gap-1 rounded-md px-2 py-1 text-xs", booking.isImportantNote ? "bg-orange-50 font-medium text-orange-800" : "bg-slate-50 text-slate-600")}>{booking.isImportantNote ? <TriangleAlert size={12} className="shrink-0" /> : <MessageSquareText size={12} className="shrink-0" />}<span className="truncate">{booking.notes}</span></span>}</td>
                  <td className="px-4 py-3"><span className="block text-sm text-slate-700">Oda {booking.roomNames.join(", ")}</span><span className="mt-1 block text-xs text-slate-400">{formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</span></td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-600">{getBookingSourceLabel(booking.source)}</td>
                  <td className="px-4 py-3"><span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-medium", bookingStatusStyles[booking.status].roomBadge)}>{statusLabels[booking.status]}</span></td>
                  <td className="px-4 py-3 font-medium text-slate-600">{booking.confirmationCode}</td>
                  <td className="px-4 py-3 text-right text-slate-400">{isOpening ? <span className="text-xs">Açılıyor…</span> : <ChevronRight className="ml-auto" size={16} />}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>

        <div className="grid gap-2.5 md:hidden">
          {items.map((booking) => <button key={booking.id} type="button" onClick={() => openBooking(booking)} className="focus-ring rounded-xl border border-slate-200 bg-white p-4 text-left">
            <span className="flex items-start justify-between gap-3"><strong className="min-w-0 truncate text-sm font-semibold text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong><span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium", bookingStatusStyles[booking.status].roomBadge)}>{statusLabels[booking.status]}</span></span>
            <span className="mt-2 block text-xs text-slate-500">Oda {booking.roomNames.join(", ")} · {booking.confirmationCode} · {getBookingSourceLabel(booking.source)}</span>
            {(booking.primaryGuestPhone || booking.primaryGuestEmail) && <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">{booking.primaryGuestPhone && <span className="inline-flex items-center gap-1"><Phone size={12} />{booking.primaryGuestPhone}</span>}{booking.primaryGuestEmail && <span className="inline-flex min-w-0 items-center gap-1"><Mail size={12} className="shrink-0" /><span className="truncate">{booking.primaryGuestEmail}</span></span>}</span>}
            {booking.notes && <span className={cn("mt-2 flex items-start gap-1.5 rounded-md px-2 py-1.5 text-xs", booking.isImportantNote ? "bg-orange-50 font-medium text-orange-800" : "bg-slate-50 text-slate-600")}>{booking.isImportantNote ? <TriangleAlert size={13} className="mt-0.5 shrink-0" /> : <MessageSquareText size={13} className="mt-0.5 shrink-0" />}<span className="line-clamp-2">{booking.notes}</span></span>}
            <span className="mt-3 block border-t border-slate-100 pt-3 text-xs text-slate-400">{formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</span>
          </button>)}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>{result?.total ?? 0} rezervasyon</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page === 1} onClick={() => updateUrlState({ page: page - 1 })}><ChevronLeft size={14} /> Önceki</Button><Button size="sm" variant="secondary" disabled={page * pageSize >= (result?.total ?? 0)} onClick={() => updateUrlState({ page: page + 1 })}>Sonraki <ChevronRight size={14} /></Button></div>
        </div>
      </>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto text-slate-300" size={28} /><p className="mb-0 mt-3 text-sm font-medium text-slate-700">Rezervasyon bulunamadı</p><p className="mb-0 mt-1 text-xs text-slate-500">Arama, durum, kaynak veya tarih filtrelerini değiştirin.</p></div>}

      <ReservationDrawer
        booking={createOpen ? null : bookingQuery.data ?? null}
        selection={null}
        rooms={roomsQuery.data ?? []}
        open={createOpen || Boolean(bookingId && bookingQuery.data)}
        onOpenChange={closeDrawer}
      />
    </PageContainer>
  );
}
