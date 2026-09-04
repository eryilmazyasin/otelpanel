import { useQuery } from "@tanstack/react-query";
import { addDays, format, startOfDay, subDays } from "date-fns";
import { useMemo, useState } from "react";

import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, CalendarSelection, CalendarView, Room } from "../../types.js";
import { CalendarHeader } from "./CalendarHeader.js";
import { GridBoard } from "./GridBoard.js";
import { ReservationDrawer } from "./ReservationDrawer.js";
import { TapeChart } from "./TapeChart.js";

export function CalendarPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id);
  const [from, setFrom] = useState(startOfDay(new Date()));
  const [view, setView] = useState<CalendarView>("tape");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [selection, setSelection] = useState<CalendarSelection>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dates = useMemo(() => Array.from({ length: 14 }, (_, index) => addDays(from, index)), [from]);
  const to = addDays(from, 14);
  const fromIso = format(from, "yyyy-MM-dd");
  const toIso = format(to, "yyyy-MM-dd");

  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const bookingsQuery = useQuery({
    queryKey: ["bookings", propertyId, fromIso, toIso],
    queryFn: () => apiRequest<Booking[]>(`/bookings?propertyId=${propertyId}&from=${fromIso}&to=${toIso}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });

  const openBooking = (booking: Booking) => { setSelectedBooking(booking); setSelection(null); setDrawerOpen(true); };
  const openSelection = (nextSelection: Exclude<CalendarSelection, null>) => { setSelectedBooking(null); setSelection(nextSelection); setDrawerOpen(true); };
  const openNew = () => { setSelectedBooking(null); setSelection(null); setDrawerOpen(true); };

  return (
    <div className="pb-20 lg:pb-0">
      <CalendarHeader from={from} view={view} onViewChange={setView} onPrevious={() => setFrom((date) => subDays(date, 14))} onNext={() => setFrom((date) => addDays(date, 14))} onToday={() => setFrom(startOfDay(new Date()))} onNew={openNew} />
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <span><i className="mr-1.5 inline-block size-2 rounded-full bg-blue-400" />Onaylandı</span><span><i className="mr-1.5 inline-block size-2 rounded-full bg-teal-500" />Konaklıyor</span><span><i className="mr-1.5 inline-block size-2 rounded-full bg-amber-400" />Opsiyon</span>
      </div>
      {(roomsQuery.isLoading || bookingsQuery.isLoading) && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Takvim yükleniyor…</div>}
      {(roomsQuery.error || bookingsQuery.error) && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Takvim yüklenemedi. API bağlantısını kontrol edin.</div>}
      {roomsQuery.data && bookingsQuery.data && (view === "tape"
        ? <TapeChart dates={dates} rooms={roomsQuery.data} bookings={bookingsQuery.data} onSelectBooking={openBooking} onSelectCell={openSelection} />
        : <GridBoard dates={dates} rooms={roomsQuery.data} bookings={bookingsQuery.data} onSelectBooking={openBooking} onSelectCell={openSelection} />)}
      <ReservationDrawer booking={selectedBooking} selection={selection} rooms={roomsQuery.data ?? []} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
