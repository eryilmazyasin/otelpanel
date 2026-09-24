import { useEffect, useMemo, useRef, useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { getBusinessDate } from '@otelpanel/contracts';
import { addDays, format, startOfDay, subDays } from 'date-fns';
import { DoorOpen, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../components/layout/PageContainer.js';
import { Button } from '../../components/ui/Button.js';
import { ErrorState } from '../../components/ui/ErrorState.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { apiRequest } from '../../lib/api.js';
import { calendarPeriodDayCount, getFocusedCalendarPeriodStart } from '../../lib/calendarPeriod.js';
import { cn } from '../../lib/cn.js';
import { useAuthStore } from '../../store/auth.js';
import { useCalendarStore } from '../../store/calendar.js';
import { bookingStatusStyles, outOfServiceStyles } from './bookingStatusStyles.js';
import { CalendarHeader } from './CalendarHeader.js';
import { CalendarToolbar } from './CalendarToolbar.js';
import { DailyOperations } from './DailyOperations.js';
import { ReservationDrawer } from './ReservationDrawer.js';
import { RoomStatusBoard } from './RoomStatusBoard.js';
import { TapeChart } from './TapeChart.js';

import type {
  DailyOperationsSummary,
  RoomOutOfService,
} from "@otelpanel/contracts";

import type { Booking, CalendarSelection, Room } from "../../types.js";
const calendarLegendStatuses = [
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
] as const;

export function CalendarPage() {
  const navigate = useNavigate();
  const session = useAuthStore((state) => state.session);
  const propertyId = session?.property.id;
  const fromIso = useCalendarStore((state) => state.fromIso);
  const view = useCalendarStore((state) => state.view);
  const setFromIso = useCalendarStore((state) => state.setFromIso);
  const setView = useCalendarStore((state) => state.setView);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [selection, setSelection] = useState<CalendarSelection>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const currentDateIso = format(now, "yyyy-MM-dd");
  const today = useMemo(() => startOfDay(new Date(`${currentDateIso}T12:00:00`)), [currentDateIso]);
  const businessDate = session
    ? getBusinessDate(
        now,
        session.property.timezone,
        session.property.businessDayCutoff,
      )
    : format(today, "yyyy-MM-dd");
  const previousBusinessDateRef = useRef(businessDate);
  const from = useMemo(() => new Date(`${fromIso}T12:00:00`), [fromIso]);
  const dates = useMemo(
    () => Array.from({ length: calendarPeriodDayCount }, (_, index) => addDays(from, index)),
    [from],
  );
  const queryFrom = view === "rooms" ? today : from;
  const queryTo = view === "rooms" ? addDays(today, 1) : addDays(from, calendarPeriodDayCount);
  const queryFromIso = format(queryFrom, "yyyy-MM-dd");
  const toIso = format(queryTo, "yyyy-MM-dd");

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (previousBusinessDateRef.current === businessDate) return;

    previousBusinessDateRef.current = businessDate;
    setFromIso(format(getFocusedCalendarPeriodStart(new Date(`${businessDate}T12:00:00`)), "yyyy-MM-dd"));
  }, [businessDate, setFromIso]);

  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const bookingsQuery = useQuery({
    queryKey: ["bookings", propertyId, queryFromIso, toIso],
    queryFn: () =>
      apiRequest<Booking[]>(
        `/bookings?propertyId=${propertyId}&from=${queryFromIso}&to=${toIso}`,
      ),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const outOfServiceQuery = useQuery({
    queryKey: ["room-out-of-service", propertyId],
    queryFn: () =>
      apiRequest<RoomOutOfService[]>(
        `/rooms/out-of-service?propertyId=${propertyId}`,
      ),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const operationsQuery = useQuery({
    queryKey: ["booking-operations", propertyId],
    queryFn: () =>
      apiRequest<DailyOperationsSummary>(
        `/bookings/operations?propertyId=${propertyId}`,
      ),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const hasNoRooms = roomsQuery.data?.length === 0;
  const canCreateReservation = Boolean(roomsQuery.data?.length);
  const canManageRooms = session?.role === 'owner' || session?.role === 'manager';

  const openBooking = (booking: Booking) => {
    setSelectedBooking(booking);
    setSelection(null);
    setDrawerOpen(true);
  };
  const openSelection = (nextSelection: Exclude<CalendarSelection, null>) => {
    setSelectedBooking(null);
    setSelection(nextSelection);
    setDrawerOpen(true);
  };
  const openNew = () => {
    if (!canCreateReservation) return;
    setSelectedBooking(null);
    setSelection(null);
    setDrawerOpen(true);
  };

  return (
    <PageContainer className="pb-20 lg:pb-0">
      <CalendarHeader onNew={openNew} newReservationDisabled={!canCreateReservation} />
      <DailyOperations
        summary={operationsQuery.data}
        isLoading={operationsQuery.isLoading}
        hasError={Boolean(operationsQuery.error)}
        onRetry={() => { void operationsQuery.refetch(); }}
      />
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/50">
        <CalendarToolbar
          from={from}
          view={view}
          onViewChange={setView}
          onPrevious={() => setFromIso(format(subDays(from, calendarPeriodDayCount), "yyyy-MM-dd"))}
          onNext={() => setFromIso(format(addDays(from, calendarPeriodDayCount), "yyyy-MM-dd"))}
          onToday={() =>
            setFromIso(format(getFocusedCalendarPeriodStart(startOfDay(new Date())), "yyyy-MM-dd"))
          }
        />
        {hasNoRooms && <div className="mx-1 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3">
          <div className="flex items-start gap-3">
            <DoorOpen size={20} className="mt-0.5 shrink-0 text-teal-700" />
            <div>
              <p className="m-0 text-sm font-semibold text-slate-900">Çizelgeniz oda eklediğinizde hazır olacak</p>
              <p className="mb-0 mt-1 text-xs text-slate-600">Aşağıdaki satırlar yalnızca önizlemedir; rezervasyon oluşturmak için önce oda tipi ve oda ekleyin.</p>
              {!canManageRooms && <p className="mb-0 mt-1 text-xs text-slate-600">Oda eklemek için işletme sahibi veya yöneticinizle görüşün.</p>}
            </div>
          </div>
          {canManageRooms && <Button size="sm" onClick={() => navigate('/settings/rooms')}><Plus size={15} /> Oda ekle</Button>}
        </div>}
        {view === "tape" && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
            {calendarLegendStatuses.map((status) => (
              <span key={status} className="inline-flex items-center gap-2">
                <i
                  className={cn(
                    "inline-block size-2 rounded-full ring-4",
                    bookingStatusStyles[status].dot,
                    bookingStatusStyles[status].dotRing,
                  )}
                />
                {bookingStatusStyles[status].label}
              </span>
            ))}
            <span className="inline-flex items-center gap-2">
              <i
                className={cn(
                  "inline-block size-2 rounded-sm ring-4",
                  outOfServiceStyles.dot,
                  outOfServiceStyles.dotRing,
                )}
              />
              {outOfServiceStyles.label}
            </span>
            {!hasNoRooms && <span className="ml-auto hidden text-slate-400 lg:inline">
              Boş bir güne tıklayarak rezervasyon oluşturun
            </span>}
          </div>
        )}
        <div className="pt-3">
          {(roomsQuery.isLoading || bookingsQuery.isLoading || outOfServiceQuery.isLoading) && <LoadingState label="Takvim yükleniyor…" className="min-h-72" />}
          {(roomsQuery.error || bookingsQuery.error || outOfServiceQuery.error) && <ErrorState message="Takvim yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin." onAction={() => { void Promise.all([roomsQuery.refetch(), bookingsQuery.refetch(), outOfServiceQuery.refetch()]); }} />}
          {roomsQuery.data &&
            bookingsQuery.data &&
            (view === "tape"
              ? outOfServiceQuery.data && (
                  <TapeChart
                    dates={dates}
                    businessDate={businessDate}
                    rooms={roomsQuery.data}
                    bookings={bookingsQuery.data}
                    outOfServiceEntries={outOfServiceQuery.data}
                    onSelectBooking={openBooking}
                    onSelectCell={openSelection}
                  />
                )
              : outOfServiceQuery.data && (
                  <RoomStatusBoard
                    today={today}
                    rooms={roomsQuery.data}
                    bookings={bookingsQuery.data}
                    outOfServiceEntries={outOfServiceQuery.data}
                    onSelectBooking={openBooking}
                    onSelectCell={openSelection}
                  />
                ))}
        </div>
      </section>
      <ReservationDrawer
        booking={selectedBooking}
        selection={selection}
        rooms={roomsQuery.data ?? []}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </PageContainer>
  );
}
