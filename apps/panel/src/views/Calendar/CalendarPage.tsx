import { useQuery } from "@tanstack/react-query";
import { addDays, format, startOfDay, subDays } from "date-fns";
import { useMemo, useState } from "react";

import { getBusinessDate } from "@otelpanel/contracts";
import type { DailyOperationsSummary, RoomOutOfService } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { useCalendarStore } from "../../store/calendar.js";
import type { Booking, CalendarSelection, Room } from "../../types.js";
import { CalendarHeader } from "./CalendarHeader.js";
import { CalendarToolbar } from "./CalendarToolbar.js";
import { DailyOperations } from "./DailyOperations.js";
import { ReservationDrawer } from "./ReservationDrawer.js";
import { RoomStatusBoard } from "./RoomStatusBoard.js";
import { TapeChart } from "./TapeChart.js";
import { bookingStatusStyles } from "./bookingStatusStyles.js";

export function CalendarPage() {
  const session = useAuthStore((state) => state.session);
  const propertyId = session?.property.id;
  const fromIso = useCalendarStore((state) => state.fromIso);
  const view = useCalendarStore((state) => state.view);
  const setFromIso = useCalendarStore((state) => state.setFromIso);
  const setView = useCalendarStore((state) => state.setView);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [selection, setSelection] = useState<CalendarSelection>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const today = useMemo(() => startOfDay(new Date()), []);
  const businessDate = session
    ? getBusinessDate(new Date(), session.property.timezone, session.property.businessDayCutoff)
    : format(today, "yyyy-MM-dd");
  const from = useMemo(() => new Date(`${fromIso}T12:00:00`), [fromIso]);
  const dates = useMemo(() => Array.from({ length: 14 }, (_, index) => addDays(from, index)), [from]);
  const queryFrom = view === "rooms" ? today : from;
  const queryTo = view === "rooms" ? addDays(today, 1) : addDays(from, 14);
  const queryFromIso = format(queryFrom, "yyyy-MM-dd");
  const toIso = format(queryTo, "yyyy-MM-dd");

  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const bookingsQuery = useQuery({
    queryKey: ["bookings", propertyId, queryFromIso, toIso],
    queryFn: () => apiRequest<Booking[]>(`/bookings?propertyId=${propertyId}&from=${queryFromIso}&to=${toIso}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const outOfServiceQuery = useQuery({
    queryKey: ["room-out-of-service", propertyId],
    queryFn: () => apiRequest<RoomOutOfService[]>(`/rooms/out-of-service?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const operationsQuery = useQuery({
    queryKey: ["booking-operations", propertyId],
    queryFn: () => apiRequest<DailyOperationsSummary>(`/bookings/operations?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });

  const openBooking = (booking: Booking) => { setSelectedBooking(booking); setSelection(null); setDrawerOpen(true); };
  const openSelection = (nextSelection: Exclude<CalendarSelection, null>) => { setSelectedBooking(null); setSelection(nextSelection); setDrawerOpen(true); };
  const openNew = () => { setSelectedBooking(null); setSelection(null); setDrawerOpen(true); };

  return (
    <PageContainer className="pb-20 lg:pb-0">
      <CalendarHeader onNew={openNew} />
      <DailyOperations summary={operationsQuery.data} isLoading={operationsQuery.isLoading} hasError={Boolean(operationsQuery.error)} />
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/50">
        <CalendarToolbar from={from} view={view} onViewChange={setView} onPrevious={() => setFromIso(format(subDays(from, 14), "yyyy-MM-dd"))} onNext={() => setFromIso(format(addDays(from, 14), "yyyy-MM-dd"))} onToday={() => setFromIso(format(startOfDay(new Date()), "yyyy-MM-dd"))} />
        {view === "tape" && <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span className="mr-1 font-medium text-slate-800">Rezervasyon durumu</span>
          <span className="inline-flex items-center gap-2"><i className={`inline-block size-2 rounded-full ring-4 ring-indigo-50 ${bookingStatusStyles.confirmed.dot}`} />Onaylandı</span>
          <span className="inline-flex items-center gap-2"><i className={`inline-block size-2 rounded-full ring-4 ring-cyan-50 ${bookingStatusStyles.checked_in.dot}`} />Konaklıyor</span>
          <span className="inline-flex items-center gap-2"><i className={`inline-block size-2 rounded-full ring-4 ring-slate-50 ${bookingStatusStyles.checked_out.dot}`} />Çıkış yaptı</span>
          <span className="inline-flex items-center gap-2"><i className={`inline-block size-2 rounded-full ring-4 ring-red-50 ${bookingStatusStyles.cancelled.dot}`} />İptal</span>
          <span className="inline-flex items-center gap-2"><i className="inline-block size-2 rounded-sm bg-slate-500 ring-4 ring-slate-100" />Satış dışı</span>
          <span className="ml-auto hidden text-slate-400 lg:inline">Boş bir güne tıklayarak rezervasyon oluşturun</span>
        </div>}
        <div className="pt-3">
          {(roomsQuery.isLoading || bookingsQuery.isLoading || outOfServiceQuery.isLoading) && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Takvim yükleniyor…</div>}
          {(roomsQuery.error || bookingsQuery.error || outOfServiceQuery.error) && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Takvim yüklenemedi. API bağlantısını kontrol edin.</div>}
          {roomsQuery.data && bookingsQuery.data && (view === "tape"
            ? outOfServiceQuery.data && <TapeChart dates={dates} businessDate={businessDate} rooms={roomsQuery.data} bookings={bookingsQuery.data} outOfServiceEntries={outOfServiceQuery.data} onSelectBooking={openBooking} onSelectCell={openSelection} />
            : outOfServiceQuery.data && <RoomStatusBoard today={today} rooms={roomsQuery.data} bookings={bookingsQuery.data} outOfServiceEntries={outOfServiceQuery.data} onSelectBooking={openBooking} onSelectCell={openSelection} />)}
        </div>
      </section>
      <ReservationDrawer booking={selectedBooking} selection={selection} rooms={roomsQuery.data ?? []} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </PageContainer>
  );
}
