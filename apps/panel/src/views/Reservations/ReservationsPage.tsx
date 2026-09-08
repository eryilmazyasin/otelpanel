import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Plus, UsersRound } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import type { BookingStatus, ReservationListItem, ReservationListResponse, ReservationListStatus } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { apiRequest } from "../../lib/api.js";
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
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export function ReservationsPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id) ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const urlState = resolveReservationListUrlState(searchParams);
  const { search, status, from, to, page } = urlState;
  const canonicalSearch = createReservationListSearchParams(urlState).toString();
  const deferredSearch = useDeferredValue(search.trim());
  const reservationsQuery = useQuery({
    queryKey: ["bookings", "search", propertyId, deferredSearch, status, from, to, page],
    queryFn: () => {
      const params = new URLSearchParams({
        propertyId,
        search: deferredSearch,
        status,
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      return apiRequest<ReservationListResponse>(`/bookings/search?${params.toString()}`);
    },
    enabled: Boolean(propertyId),
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const bookingQuery = useQuery({
    queryKey: ["booking", selectedBookingId],
    queryFn: () => apiRequest<Booking>(`/bookings/${selectedBookingId}`),
    enabled: Boolean(selectedBookingId),
    staleTime: 0,
  });
  const result = reservationsQuery.data;
  const items = result?.items ?? [];
  useEffect(() => {
    if (canonicalSearch !== searchParams.toString()) setSearchParams(new URLSearchParams(canonicalSearch), { replace: true });
  }, [canonicalSearch, searchParams, setSearchParams]);
  useEffect(() => {
    if (!result || page === 1 || (page - 1) * pageSize < result.total) return;
    setSearchParams(createReservationListSearchParams({ search, status, from, to, page: Math.max(1, Math.ceil(result.total / pageSize)) }), { replace: true });
  }, [from, page, result, search, setSearchParams, status, to]);
  const updateUrlState = (patch: ReservationListUrlPatch, replace = false) => {
    setSearchParams(createReservationListSearchParams({ ...urlState, ...patch }), { replace });
  };
  const changeStatus = (value: ReservationListStatus) => updateUrlState({ status: value, page: 1 });
  const changeSearch = (value: string) => updateUrlState({ search: value, page: 1 }, true);
  const changeFrom = (value: string) => updateUrlState({ from: value, to: to && to < value ? value : to, page: 1 });
  const changeTo = (value: string) => updateUrlState({ to: value, from: from && from > value ? value : from, page: 1 });
  const clearDates = () => updateUrlState({ from: "", to: "", page: 1 });
  const openBooking = (booking: ReservationListItem) => { setCreateOpen(false); setSelectedBookingId(booking.id); };
  const closeDrawer = (nextOpen: boolean) => {
    if (nextOpen) return;
    setCreateOpen(false);
    setSelectedBookingId(null);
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
          <Button onClick={() => { setSelectedBookingId(null); setCreateOpen(true); }}><Plus size={15} /> Yeni rezervasyon</Button>
        </div>
      </div>

      <div className="mb-3">
        <FilterToolbar
          options={(Object.keys(filterLabels) as ReservationListStatus[]).map((item) => ({ value: item, label: filterLabels[item], count: result?.counts[item] ?? 0 }))}
          value={status}
          onValueChange={changeStatus}
          searchValue={search}
          onSearchChange={changeSearch}
          searchLabel="Rezervasyon ara"
          searchPlaceholder="Misafir, oda veya rezervasyon kodu"
        />
      </div>
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1"><label htmlFor="reservation-filter-from" className="text-xs font-medium text-slate-600">Konaklama başlangıcı</label><DatePicker id="reservation-filter-from" value={from} onValueChange={changeFrom} placeholder="Başlangıç seçin" ariaLabel="Konaklama başlangıç tarihi" className="mt-1.5" /></div>
        <div className="min-w-0 flex-1"><label htmlFor="reservation-filter-to" className="text-xs font-medium text-slate-600">Konaklama bitişi</label><DatePicker id="reservation-filter-to" value={to} onValueChange={changeTo} placeholder="Bitiş seçin" ariaLabel="Konaklama bitiş tarihi" className="mt-1.5" /></div>
        <Button type="button" size="sm" variant="ghost" disabled={!from && !to} onClick={clearDates}>Tarihleri temizle</Button>
      </div>

      {reservationsQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Rezervasyonlar yükleniyor…</div>}
      {reservationsQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{reservationsQuery.error.message}</div>}
      {bookingQuery.error && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => bookingQuery.refetch()}>Tekrar dene</Button></div>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length > 0 && <>
        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
          <table className="w-full border-collapse text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-4 py-3">Misafir</th><th className="px-4 py-3">Konaklama</th><th className="px-4 py-3">Durum</th><th className="px-4 py-3">Rezervasyon kodu</th><th className="w-12 px-4 py-3"><span className="sr-only">Detay</span></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((booking) => {
                const isOpening = selectedBookingId === booking.id && bookingQuery.isLoading;
                return <tr key={booking.id} tabIndex={0} onClick={() => openBooking(booking)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") openBooking(booking); }} className="cursor-pointer text-sm transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none">
                  <td className="px-4 py-3"><strong className="block font-medium text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 flex items-center gap-1 text-xs text-slate-400"><UsersRound size={12} />{booking.guestCount} konaklayan</span></td>
                  <td className="px-4 py-3"><span className="block text-sm text-slate-700">Oda {booking.roomNames.join(", ")}</span><span className="mt-1 block text-xs text-slate-400">{formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</span></td>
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
            <span className="mt-2 block text-xs text-slate-500">Oda {booking.roomNames.join(", ")} · {booking.confirmationCode}</span>
            <span className="mt-3 block border-t border-slate-100 pt-3 text-xs text-slate-400">{formatDate(booking.checkIn)} – {formatDate(booking.checkOut)}</span>
          </button>)}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>{result?.total ?? 0} rezervasyon</span>
          <div className="flex gap-2"><Button size="sm" variant="secondary" disabled={page === 1} onClick={() => updateUrlState({ page: page - 1 })}><ChevronLeft size={14} /> Önceki</Button><Button size="sm" variant="secondary" disabled={page * pageSize >= (result?.total ?? 0)} onClick={() => updateUrlState({ page: page + 1 })}>Sonraki <ChevronRight size={14} /></Button></div>
        </div>
      </>}

      {!reservationsQuery.isLoading && !reservationsQuery.error && items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto text-slate-300" size={28} /><p className="mb-0 mt-3 text-sm font-medium text-slate-700">Rezervasyon bulunamadı</p><p className="mb-0 mt-1 text-xs text-slate-500">Arama, durum veya tarih filtrelerini değiştirin.</p></div>}

      <ReservationDrawer
        booking={createOpen ? null : bookingQuery.data ?? null}
        selection={null}
        rooms={roomsQuery.data ?? []}
        open={createOpen || Boolean(selectedBookingId && bookingQuery.data)}
        onOpenChange={closeDrawer}
      />
    </PageContainer>
  );
}
