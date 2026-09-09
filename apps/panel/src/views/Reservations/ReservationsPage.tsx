import * as Popover from "@radix-ui/react-popover";
import { useQuery } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays, endOfMonth, format, startOfMonth } from "date-fns";
import { tr } from "date-fns/locale";
import { Ban, BedDouble, CalendarClock, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, LogIn, LogOut, Mail, MessageSquareText, Phone, Plus, Printer, SlidersHorizontal, TriangleAlert, UserX, UsersRound, X } from "lucide-react";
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
import { getFolioBalanceSummary } from "../Calendar/folioBalance.js";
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
const statusIcons = {
  confirmed: CheckCircle2,
  checked_in: LogIn,
  checked_out: LogOut,
  cancelled: Ban,
  no_show: UserX,
} satisfies Record<BookingStatus, typeof CheckCircle2>;
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });
const getStayNightCount = (checkIn: string, checkOut: string) => Math.max(0, differenceInCalendarDays(new Date(`${checkOut}T12:00:00`), new Date(`${checkIn}T12:00:00`)));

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
  const activeFilterCount = [search, status !== "all", source !== "all", sort !== "created_desc", from || to, arrivalFrom || arrivalTo, departureFrom || departureTo].filter(Boolean).length;
  const businessDate = upcomingSummary?.businessDate ?? "";
  const sevenDayPrintEnd = businessDate ? format(addDays(new Date(`${businessDate}T12:00:00`), 6), "yyyy-MM-dd") : "";
  const monthPrintFrom = businessDate ? format(startOfMonth(new Date(`${businessDate}T12:00:00`)), "yyyy-MM-dd") : "";
  const monthPrintTo = businessDate ? format(endOfMonth(new Date(`${businessDate}T12:00:00`)), "yyyy-MM-dd") : "";
  const currentViewPrintSearch = createReservationListSearchParams({ ...urlState, page: 1, bookingId: null }).toString();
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
        <div className="flex flex-wrap justify-end gap-2">
          <Link to="/calendar" className="focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><CalendarDays size={15} /> Takvime git</Link>
          <details className="group relative"><summary className="focus-ring flex h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 [&::-webkit-details-marker]:hidden"><Printer size={15} />Listeyi yazdır<ChevronDown size={13} className="transition group-open:rotate-180" /></summary><div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">{businessDate ? <><Link to={`/reservations/print?period=today&arrivalFrom=${businessDate}&arrivalTo=${businessDate}&sort=check_in_asc`} target="_blank" rel="noreferrer" className="focus-ring block rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><strong className="block font-medium">Bugünkü girişler</strong><span className="mt-0.5 block text-xs text-slate-400">{formatDate(businessDate)}</span></Link><Link to={`/reservations/print?period=week&arrivalFrom=${businessDate}&arrivalTo=${sevenDayPrintEnd}&sort=check_in_asc`} target="_blank" rel="noreferrer" className="focus-ring block rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><strong className="block font-medium">Gelecek 7 gün</strong><span className="mt-0.5 block text-xs text-slate-400">Planlanan giriş tarihine göre</span></Link><Link to={`/reservations/print?period=month&arrivalFrom=${monthPrintFrom}&arrivalTo=${monthPrintTo}&sort=check_in_asc`} target="_blank" rel="noreferrer" className="focus-ring block rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><strong className="block font-medium">Bu ay</strong><span className="mt-0.5 block text-xs text-slate-400">Planlanan giriş tarihine göre</span></Link></> : <span className="block px-3 py-2.5 text-xs text-slate-400">İşletme tarihi yükleniyor…</span>}<Link to={`/reservations/print?period=filtered${currentViewPrintSearch ? `&${currentViewPrintSearch}` : ""}`} target="_blank" rel="noreferrer" className="focus-ring block rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><strong className="block font-medium">Mevcut filtreler</strong><span className="mt-0.5 block text-xs text-slate-400">Ekrandaki arama ve filtrelerle</span></Link></div></details>
          <Button onClick={() => { if (bookingId) updateUrlState({ bookingId: null }, true); setDetailOpenError(null); setCreateOpen(true); }}><Plus size={15} /> Yeni rezervasyon</Button>
        </div>
      </div>

      <section className="mb-4 rounded-xl bg-white p-4 shadow-sm" aria-labelledby="upcoming-reservations-title">
        <div><h2 id="upcoming-reservations-title" className="m-0 text-sm font-semibold text-slate-900">7 günlük rezervasyon akışı</h2><p className="mb-0 mt-0.5 text-xs text-slate-500">{upcomingSummary && sevenDayArrivalEnd ? `${formatDate(upcomingSummary.businessDate)} – ${formatDate(sevenDayArrivalEnd)} · ` : ""}Planlanan geliş ve çıkışlara göre hızlı filtreler</p></div>
        {upcomingSummaryQuery.isLoading && <p className="mb-0 mt-4 text-sm text-slate-500">Yaklaşan rezervasyonlar yükleniyor…</p>}
        {upcomingSummaryQuery.error && <p className="mb-0 mt-4 text-sm text-red-600">Yaklaşan rezervasyon özeti yüklenemedi.</p>}
        {upcomingSummary && <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <article className="rounded-xl bg-violet-50/70 p-3"><div className="mb-2 flex items-center gap-2 text-violet-800"><CalendarClock size={16} /><h3 className="m-0 text-xs font-semibold uppercase tracking-wide">Geliş rezervasyonları</h3></div><div className="grid grid-cols-3 gap-2">
            <button type="button" disabled={(upcomingSummary.days[0]?.bookingCount ?? 0) === 0} onClick={() => filterByArrivalRange(upcomingSummary.businessDate, upcomingSummary.businessDate)} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", arrivalFrom === upcomingSummary.businessDate && arrivalTo === upcomingSummary.businessDate && "ring-2 ring-violet-500")}><span className="block text-[11px] font-medium text-violet-700">Bugün</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{upcomingSummary.days[0]?.bookingCount ?? 0}</strong><span className="text-[10px] text-slate-500">{(upcomingSummary.days[0]?.bookingCount ?? 0) === 0 ? "Geliş yok" : "rezervasyon"}</span></button>
            <button type="button" disabled={(upcomingSummary.days[1]?.bookingCount ?? 0) === 0} onClick={() => { const tomorrow = upcomingSummary.days[1]?.date; if (tomorrow) filterByArrivalRange(tomorrow, tomorrow); }} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", Boolean(upcomingSummary.days[1] && arrivalFrom === upcomingSummary.days[1].date && arrivalTo === upcomingSummary.days[1].date) && "ring-2 ring-violet-500")}><span className="block text-[11px] font-medium text-violet-700">Yarın</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{upcomingSummary.days[1]?.bookingCount ?? 0}</strong><span className="text-[10px] text-slate-500">{(upcomingSummary.days[1]?.bookingCount ?? 0) === 0 ? "Geliş yok" : "rezervasyon"}</span></button>
            <button type="button" disabled={sevenDayArrivalCount === 0 || !sevenDayArrivalEnd} onClick={() => filterByArrivalRange(upcomingSummary.businessDate, sevenDayArrivalEnd)} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", arrivalFrom === upcomingSummary.businessDate && arrivalTo === sevenDayArrivalEnd && "ring-2 ring-violet-500")}><span className="block text-[11px] font-medium text-violet-700">7 gün</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{sevenDayArrivalCount}</strong><span className="text-[10px] text-slate-500">{sevenDayArrivalCount === 0 ? "Geliş yok" : "rezervasyon"}</span></button>
          </div></article>
          <article className="rounded-xl bg-orange-50/80 p-3"><div className="mb-2 flex items-center gap-2 text-orange-800"><BedDouble size={16} /><h3 className="m-0 text-xs font-semibold uppercase tracking-wide">Çıkış odaları</h3></div><div className="grid grid-cols-3 gap-2">
            <button type="button" disabled={(upcomingSummary.days[0]?.departureRoomCount ?? 0) === 0} onClick={() => filterByDepartureRange(upcomingSummary.businessDate, upcomingSummary.businessDate)} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", departureFrom === upcomingSummary.businessDate && departureTo === upcomingSummary.businessDate && "ring-2 ring-orange-500")}><span className="block text-[11px] font-medium text-orange-700">Bugün</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{upcomingSummary.days[0]?.departureRoomCount ?? 0}</strong><span className="text-[10px] text-slate-500">{(upcomingSummary.days[0]?.departureRoomCount ?? 0) === 0 ? "Çıkış yok" : `oda · ${upcomingSummary.days[0]?.departureBookingCount ?? 0} rezervasyon`}</span></button>
            <button type="button" disabled={(upcomingSummary.days[1]?.departureRoomCount ?? 0) === 0} onClick={() => { const tomorrow = upcomingSummary.days[1]?.date; if (tomorrow) filterByDepartureRange(tomorrow, tomorrow); }} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", Boolean(upcomingSummary.days[1] && departureFrom === upcomingSummary.days[1].date && departureTo === upcomingSummary.days[1].date) && "ring-2 ring-orange-500")}><span className="block text-[11px] font-medium text-orange-700">Yarın</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{upcomingSummary.days[1]?.departureRoomCount ?? 0}</strong><span className="text-[10px] text-slate-500">{(upcomingSummary.days[1]?.departureRoomCount ?? 0) === 0 ? "Çıkış yok" : `oda · ${upcomingSummary.days[1]?.departureBookingCount ?? 0} rezervasyon`}</span></button>
            <button type="button" disabled={sevenDayDepartureRoomCount === 0 || !sevenDayArrivalEnd} onClick={() => filterByDepartureRange(upcomingSummary.businessDate, sevenDayArrivalEnd)} className={cn("focus-ring rounded-lg bg-white/80 px-2.5 py-2 text-left transition hover:bg-white disabled:cursor-default disabled:opacity-50", departureFrom === upcomingSummary.businessDate && departureTo === sevenDayArrivalEnd && "ring-2 ring-orange-500")}><span className="block text-[11px] font-medium text-orange-700">7 gün</span><strong className="mt-1 block text-lg font-semibold tabular-nums text-slate-900">{sevenDayDepartureRoomCount}</strong><span className="text-[10px] text-slate-500">{sevenDayDepartureRoomCount === 0 ? "Çıkış yok" : `oda · ${upcomingSummary.sevenDayDepartureBookingCount} rezervasyon`}</span></button>
          </div></article>
        </div>}
      </section>

      <div className="mb-4">
        <FilterToolbar
          options={(Object.keys(filterLabels) as ReservationListStatus[]).map((item) => ({ value: item, label: filterLabels[item], count: result?.counts[item] ?? 0 }))}
          value={status}
          onValueChange={changeStatus}
          filterLabel="Rezervasyon durumu"
          compactFilterLabel="Durum"
          countNoun="rezervasyon"
          searchValue={search}
          onSearchChange={changeSearch}
          searchLabel="Rezervasyon ara"
          searchPlaceholder="Misafir, iletişim, oda, kod veya not"
          actions={<>
            <Popover.Root>
              <Popover.Trigger asChild>
                <Button type="button" size="sm" variant="secondary"><SlidersHorizontal size={14} />Filtreler{activeFilterCount > 0 && <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-teal-800">{activeFilterCount}</span>}<ChevronDown size={13} /></Button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="end" sideOffset={8} collisionPadding={12} className="z-[70] w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                  <div className="mb-4"><h3 className="m-0 text-sm font-semibold text-slate-900">Filtreler</h3><p className="mb-0 mt-1 text-xs text-slate-500">Konaklama, kaynak ve liste sırasını daraltın.</p></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><label htmlFor="reservation-filter-from" className="text-xs font-medium text-slate-600">Konaklama başlangıcı</label><DatePicker id="reservation-filter-from" value={from} onValueChange={changeFrom} placeholder="Başlangıç seçin" ariaLabel="Konaklama başlangıç tarihi" className="mt-1 h-8 rounded-md px-2.5 text-xs [&_svg]:size-3.5" /></div>
                    <div><label htmlFor="reservation-filter-to" className="text-xs font-medium text-slate-600">Konaklama bitişi</label><DatePicker id="reservation-filter-to" value={to} onValueChange={changeTo} placeholder="Bitiş seçin" ariaLabel="Konaklama bitiş tarihi" className="mt-1 h-8 rounded-md px-2.5 text-xs [&_svg]:size-3.5" /></div>
                    <div><label htmlFor="reservation-source-filter" className="text-xs font-medium text-slate-600">Rezervasyon kaynağı</label><Select id="reservation-source-filter" value={source} onValueChange={changeSource} options={sourceFilterOptions} ariaLabel="Rezervasyon kaynağı filtresi" size="sm" className="mt-1" /></div>
                    <div><label htmlFor="reservation-sort" className="text-xs font-medium text-slate-600">Sıralama</label><Select id="reservation-sort" value={sort} onValueChange={changeSort} options={sortOptions} ariaLabel="Rezervasyon sıralaması" size="sm" className="mt-1 [&>span]:truncate" /></div>
                  </div>
                  {(arrivalFrom || arrivalTo || departureFrom || departureTo) && <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 mt-0 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Akıştan uygulananlar</p><div className="flex flex-wrap gap-2">{(arrivalFrom || arrivalTo) && <button type="button" onClick={() => updateUrlState({ arrivalFrom: "", arrivalTo: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-violet-50 py-1 pl-2.5 pr-2 text-xs font-medium text-violet-800 hover:bg-violet-100"><span>Giriş: {arrivalFrom && arrivalTo && arrivalFrom !== arrivalTo ? `${formatDate(arrivalFrom)} – ${formatDate(arrivalTo)}` : formatDate(arrivalFrom || arrivalTo)}</span><X size={12} /></button>}{(departureFrom || departureTo) && <button type="button" onClick={() => updateUrlState({ departureFrom: "", departureTo: "", page: 1 })} className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-orange-50 py-1 pl-2.5 pr-2 text-xs font-medium text-orange-800 hover:bg-orange-100"><span>Çıkış: {departureFrom && departureTo && departureFrom !== departureTo ? `${formatDate(departureFrom)} – ${formatDate(departureTo)}` : formatDate(departureFrom || departureTo)}</span><X size={12} /></button>}</div></div>}
                  {hasActiveFilters && <div className="mt-4 border-t border-slate-100 pt-3"><Popover.Close asChild><Button type="button" size="sm" variant="ghost" className="w-full justify-center" onClick={clearFilters}><X size={14} />Tümünü temizle</Button></Popover.Close></div>}
                  <Popover.Arrow className="fill-white" />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </>}
        />
      </div>
      {reservationsQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Rezervasyonlar yükleniyor…</div>}
      {reservationsQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{reservationsQuery.error.message}</div>}
      {detailOpenError && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{detailOpenError}</span><Button size="sm" variant="secondary" onClick={() => setDetailOpenError(null)}>Kapat</Button></div>}
      {bookingQuery.error && !detailOpenError && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => bookingQuery.refetch()}>Tekrar dene</Button></div>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length > 0 && <>
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full table-fixed border-collapse text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="w-[24%] px-3 py-3 xl:w-[22%]">Misafir</th><th className="w-[21%] px-3 py-3 xl:w-[18%]">Konaklama</th><th className="w-[11%] px-3 py-3 xl:w-[10%]">Oda</th><th className="w-[17%] px-3 py-3 xl:w-[14%]">Durum</th><th className="w-[23%] px-3 py-3 xl:w-[17%]">Ödeme</th><th className="hidden w-[15%] px-3 py-3 xl:table-cell">Kaynak / Kod</th><th className="w-[4%] px-2 py-3"><span className="sr-only">Detay</span></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((booking) => {
                const StatusIcon = statusIcons[booking.status];
                const nightCount = getStayNightCount(booking.checkIn, booking.checkOut);
                const folioSummary = getFolioBalanceSummary(booking.folioBalanceMinor, booking.currency);
                return <tr key={booking.id} tabIndex={0} onClick={() => openBooking(booking)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") openBooking(booking); }} className="cursor-pointer text-sm transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none">
                  <td className="px-3 py-3"><strong className="block truncate font-medium text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 flex items-center gap-1 text-xs text-slate-400"><UsersRound size={12} />{booking.guestCount} konaklayan</span>{booking.primaryGuestPhone && <span className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500"><Phone size={12} className="shrink-0" />{booking.primaryGuestPhone}</span>}{booking.notes && <span className={cn("mt-1 flex items-center gap-1 truncate text-xs", booking.isImportantNote ? "font-medium text-orange-800" : "text-slate-500")}>{booking.isImportantNote ? <TriangleAlert size={12} className="shrink-0" /> : <MessageSquareText size={12} className="shrink-0" />}<span className="truncate">{booking.notes}</span></span>}</td>
                  <td className="px-3 py-3"><span className="block truncate text-sm text-slate-700">{formatDate(booking.checkIn)}</span><span className="mt-1 block truncate text-xs text-slate-400">{formatDate(booking.checkOut)} · {nightCount} gece</span></td>
                  <td className="truncate px-3 py-3 font-medium text-slate-700" title={booking.roomNames.join(", ")}>{booking.roomNames.length > 0 ? booking.roomNames.join(", ") : "Atanmadı"}</td>
                  <td className="px-3 py-3"><span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium", bookingStatusStyles[booking.status].roomBadge)}><StatusIcon size={12} className="shrink-0" aria-hidden="true" /><span className="truncate">{statusLabels[booking.status]}</span></span></td>
                  <td className="px-3 py-3"><span className={cn("inline-flex max-w-full rounded-md px-2 py-1 text-xs font-medium", folioSummary.kind === "settled" && "bg-teal-50 text-teal-700", folioSummary.kind === "due" && "bg-orange-50 text-orange-800", (folioSummary.kind === "credit" || folioSummary.kind === "unavailable") && "bg-slate-100 text-slate-600")}><span className="truncate">{folioSummary.label}</span></span></td>
                  <td className="hidden px-3 py-3 xl:table-cell"><span className="block truncate text-xs font-medium text-slate-600">{getBookingSourceLabel(booking.source)}</span><span className="mt-1 block truncate text-xs text-slate-400">{booking.confirmationCode}</span></td>
                  <td className="px-2 py-3 text-right text-slate-400"><ChevronRight className="ml-auto" size={16} aria-hidden="true" /></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>

        <div className="grid gap-2.5 md:hidden">
          {items.map((booking) => { const StatusIcon = statusIcons[booking.status]; const folioSummary = getFolioBalanceSummary(booking.folioBalanceMinor, booking.currency); return <button key={booking.id} type="button" onClick={() => openBooking(booking)} className="focus-ring relative w-full rounded-xl border border-slate-200 bg-white py-4 pl-4 pr-10 text-left">
            <span className="flex items-start justify-between gap-3"><strong className="min-w-0 truncate text-sm font-semibold text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong><span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium", bookingStatusStyles[booking.status].roomBadge)}><StatusIcon size={11} aria-hidden="true" />{statusLabels[booking.status]}</span></span>
            <span className="mt-2 block text-xs text-slate-500">Oda {booking.roomNames.length > 0 ? booking.roomNames.join(", ") : "atanmadı"} · {booking.confirmationCode} · {getBookingSourceLabel(booking.source)}</span>
            <span className={cn("mt-2 inline-flex rounded-md px-2 py-1 text-xs font-medium", folioSummary.kind === "settled" && "bg-teal-50 text-teal-700", folioSummary.kind === "due" && "bg-orange-50 text-orange-800", (folioSummary.kind === "credit" || folioSummary.kind === "unavailable") && "bg-slate-100 text-slate-600")}>{folioSummary.label}</span>
            {(booking.primaryGuestPhone || booking.primaryGuestEmail) && <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">{booking.primaryGuestPhone && <span className="inline-flex items-center gap-1"><Phone size={12} />{booking.primaryGuestPhone}</span>}{booking.primaryGuestEmail && <span className="inline-flex min-w-0 items-center gap-1"><Mail size={12} className="shrink-0" /><span className="truncate">{booking.primaryGuestEmail}</span></span>}</span>}
            {booking.notes && <span className={cn("mt-2 flex items-start gap-1.5 rounded-md px-2 py-1.5 text-xs", booking.isImportantNote ? "bg-orange-50 font-medium text-orange-800" : "bg-slate-50 text-slate-600")}>{booking.isImportantNote ? <TriangleAlert size={13} className="mt-0.5 shrink-0" /> : <MessageSquareText size={13} className="mt-0.5 shrink-0" />}<span className="line-clamp-2">{booking.notes}</span></span>}
            <span className="mt-3 block border-t border-slate-100 pt-3 text-xs text-slate-400">{formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} · {getStayNightCount(booking.checkIn, booking.checkOut)} gece</span>
            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} aria-hidden="true" />
          </button>; })}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>{result?.total ?? 0} rezervasyon · Sayfa {page} / {Math.max(1, Math.ceil((result?.total ?? 0) / pageSize))}</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page === 1} onClick={() => updateUrlState({ page: page - 1 })}><ChevronLeft size={14} /> Önceki</Button><Button size="sm" variant="secondary" disabled={page * pageSize >= (result?.total ?? 0)} onClick={() => updateUrlState({ page: page + 1 })}>Sonraki <ChevronRight size={14} /></Button></div>
        </div>
      </>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto text-slate-300" size={28} /><p className="mb-0 mt-3 text-sm font-medium text-slate-700">{hasActiveFilters ? "Filtrelerle eşleşen rezervasyon yok" : "Henüz rezervasyon yok"}</p><p className="mb-0 mt-1 text-xs text-slate-500">{hasActiveFilters ? "Filtreleri değiştirin veya temizleyerek tüm rezervasyonları görün." : "Yeni rezervasyon oluşturduğunuzda kayıtlar burada görünecek."}</p>{hasActiveFilters && <Button type="button" size="sm" variant="secondary" className="mt-4" onClick={clearFilters}>Filtreleri temizle</Button>}</div>}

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
