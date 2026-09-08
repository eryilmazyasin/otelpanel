import { differenceInCalendarDays, format, isSameDay, isWeekend } from "date-fns";
import { CalendarOff, CircleAlert, Plus, UsersRound } from "lucide-react";
import { tr } from "date-fns/locale";

import { cn } from "../../lib/cn.js";
import type { CalendarBoardProps } from "./Calendar.types.js";
import { getBookingArrivalAttention } from "./bookingArrival.js";
import { bookingStatusStyles } from "./bookingStatusStyles.js";
import { getTapeChartLaneLayout } from "./tapeChartLayout.js";

const dayWidth = 120;
const labelWidth = 168;

const formatNightlyRate = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format(Number(amountMinor) / 100);

export function TapeChart({ dates, businessDate, rooms, bookings, outOfServiceEntries, onSelectBooking, onSelectCell }: CalendarBoardProps) {
  const firstDate = dates[0];
  if (!firstDate) return null;

  return (
    <div className="calendar-scrollbar max-h-[calc(100dvh-16.5rem)] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/60">
      <div style={{ minWidth: labelWidth + dates.length * dayWidth }}>
        <div className="sticky top-0 z-30 flex h-16 border-b border-slate-200 bg-white">
          <div style={{ width: labelWidth }} className="sticky left-0 top-0 z-40 flex shrink-0 flex-col justify-center border-r border-slate-200 bg-white px-4 shadow-[2px_0_0_0_rgb(226_232_240/0.7)]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Odalar</span>
            <span className="mt-0.5 text-[11px] text-slate-400">{rooms.length} oda</span>
          </div>
          {dates.map((date) => (
            <div key={date.toISOString()} style={{ width: dayWidth }} className={cn("relative flex shrink-0 flex-col items-center justify-center border-r border-slate-100 px-3 text-center", isWeekend(date) && "bg-slate-50/70", isSameDay(date, new Date()) && "bg-teal-50") }>
              {isSameDay(date, new Date()) && <span className="absolute left-1/2 top-1 h-0.5 w-8 -translate-x-1/2 rounded-full bg-teal-500" />}
              <span className={cn("block text-[10px] font-medium uppercase tracking-wide text-slate-400", isSameDay(date, new Date()) && "text-teal-700")}>{format(date, "EEE", { locale: tr })}</span>
              <span className={cn("mt-0.5 text-sm font-semibold text-slate-700", isSameDay(date, new Date()) && "text-teal-900")}>{format(date, "d MMM", { locale: tr })}</span>
              {isSameDay(date, new Date()) && <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide text-teal-600">Bugün</span>}
            </div>
          ))}
        </div>
        {rooms.map((room) => {
          const roomBookings = bookings.flatMap((booking) => booking.rooms.filter((item) => item.roomId === room.id).map((item) => ({ booking, room: item })));
          const visibleRoomBookings = roomBookings.map(({ booking, room: bookingRoom }) => ({
            booking,
            bookingRoom,
            starts: differenceInCalendarDays(new Date(`${bookingRoom.checkIn}T00:00:00`), firstDate),
            ends: Math.min(dates.length, differenceInCalendarDays(new Date(`${bookingRoom.checkOut}T00:00:00`), firstDate)),
          })).filter((item) => item.ends > 0 && item.starts < dates.length);
          const visibleOutOfServiceEntries = outOfServiceEntries.filter((entry) => entry.roomId === room.id && !entry.cancelledAt).map((entry) => ({
            entry,
            starts: differenceInCalendarDays(new Date(`${entry.startsOn}T00:00:00`), firstDate),
            ends: Math.min(dates.length, differenceInCalendarDays(new Date(`${entry.endsOn}T00:00:00`), firstDate)),
          })).filter((item) => item.ends > 0 && item.starts < dates.length);
          const laneLayout = getTapeChartLaneLayout([...visibleRoomBookings.map(({ booking, bookingRoom, starts, ends }) => ({
            id: bookingRoom.id,
            starts: Math.max(0, starts),
            ends,
            isCancelled: booking.status === "cancelled",
          })), ...visibleOutOfServiceEntries.map(({ entry, starts, ends }) => ({
            id: `out-of-service:${entry.id}`,
            starts: Math.max(0, starts),
            ends,
            isCancelled: false,
          }))]);
          const laneByBookingRoomId = new Map(laneLayout.placements.map((item) => [item.id, item.lane]));
          // Cancelled-only lanes act as compact history markers while active reservations keep their full detail height.
          const laneHeights = Array.from({ length: Math.max(1, laneLayout.laneCount) }, (_, lane) => (
            laneLayout.placements.some((item) => item.lane === lane && !item.isCancelled) ? 52 : 36
          ));
          const laneTop = (lane: number) => 10 + laneHeights.slice(0, lane).reduce((total, height) => total + height + 6, 0);
          const rowHeight = Math.max(72, 20 + laneHeights.reduce((total, height) => total + height, 0) + Math.max(0, laneHeights.length - 1) * 6);
          return (
            <div key={room.id} style={{ height: rowHeight }} className="group/row relative flex border-b border-slate-100 last:border-0 hover:bg-slate-50/40">
              <div style={{ width: labelWidth }} className="sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-slate-200 bg-white px-4 shadow-[2px_0_0_0_rgb(226_232_240/0.7)] group-hover/row:bg-slate-50">
                <span className="text-sm font-semibold text-slate-900">Oda {room.name}</span>
                <span className="mt-0.5 truncate text-[11px] text-slate-400">{room.roomTypeName}{room.floor ? ` · ${room.floor}. kat` : ""}</span>
              </div>
              {dates.map((date) => (
                <button
                  key={date.toISOString()}
                  style={{ width: dayWidth }}
                  onClick={() => onSelectCell({ roomId: room.id, checkIn: format(date, "yyyy-MM-dd") })}
                  className={cn("focus-ring group/cell grid shrink-0 place-items-center border-r border-slate-100 transition hover:bg-teal-50/70", isWeekend(date) && "bg-slate-50/50", isSameDay(date, new Date()) && "bg-teal-50/40")}
                  aria-label={`${room.name}, ${format(date, "d MMMM", { locale: tr })}`}
                ><Plus size={15} className="text-teal-600 opacity-0 transition group-hover/cell:opacity-60" /></button>
              ))}
              {visibleRoomBookings.map(({ booking, bookingRoom, starts, ends }) => {
                const nights = differenceInCalendarDays(new Date(`${bookingRoom.checkOut}T00:00:00`), new Date(`${bookingRoom.checkIn}T00:00:00`));
                const nightlyRate = Number(bookingRoom.nightlyRateMinor);
                const roomGuests = booking.guests.filter((guest) => guest.roomId === bookingRoom.roomId);
                const leadRoomGuest = roomGuests.find((guest) => guest.isPrimary) ?? roomGuests[0] ?? booking.primaryGuest;
                const guestCount = roomGuests.length;
                const arrivalAttention = bookingRoom.occupancyStatus === "checked_in" ? getBookingArrivalAttention(booking, businessDate) : null;
                const clippedStart = Math.max(0, starts);
                const lane = laneByBookingRoomId.get(bookingRoom.id) ?? 0;
                return (
                  <button
                    key={bookingRoom.id}
                    onClick={() => onSelectBooking(booking)}
                    style={{ left: labelWidth + clippedStart * dayWidth + 5, top: laneTop(lane), width: Math.max(40, (ends - clippedStart) * dayWidth - 10) }}
                    aria-label={`${leadRoomGuest ? `${leadRoomGuest.firstName} ${leadRoomGuest.lastName}` : "Misafir atanmamış"}, ${guestCount} misafir, ${nights} gece`}
                    className={cn(
                      "focus-ring absolute z-10 overflow-hidden rounded-xl border px-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                      booking.status === "cancelled" ? "h-9" : "h-[52px]",
                      bookingStatusStyles[bookingRoom.occupancyStatus].tape,
                      booking.status === "cancelled" && "opacity-60",
                    )}
                  >
                    <span className={cn("flex items-center gap-1.5", booking.status === "cancelled" ? "h-full leading-none" : "leading-5")}>
                      <span className="min-w-0 truncate text-xs font-semibold">{leadRoomGuest ? `${leadRoomGuest.firstName} ${leadRoomGuest.lastName}` : "Misafir atanmamış"}</span>
                      {booking.status === "cancelled" ? <span className="ml-auto shrink-0 text-[9px] font-semibold uppercase tracking-wide">İptal</span> : guestCount > 1 && <span title={`Toplam ${guestCount} misafir`} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/65 px-1.5 py-0.5 text-[9px] font-semibold"><UsersRound size={10} />{guestCount}</span>}
                    </span>
                    {booking.status !== "cancelled" && <span className="flex items-center gap-1 truncate text-[10px] leading-4">
                      {arrivalAttention && <span className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 font-medium",
                        arrivalAttention.kind === "overdue" ? "bg-orange-100 text-orange-800" : "bg-amber-100 text-amber-800",
                      )}><CircleAlert size={10} />{arrivalAttention.label}</span>}
                      <span className="truncate opacity-75">{nights} gece{nightlyRate > 0 ? ` · ${formatNightlyRate(bookingRoom.nightlyRateMinor, booking.currency)}/gece` : ""}</span>
                    </span>}
                  </button>
                );
              })}
              {visibleOutOfServiceEntries.map(({ entry, starts, ends }) => {
                const clippedStart = Math.max(0, starts);
                const lane = laneByBookingRoomId.get(`out-of-service:${entry.id}`) ?? 0;
                return <div key={entry.id} title={entry.reason} style={{ left: labelWidth + clippedStart * dayWidth + 5, top: laneTop(lane), width: Math.max(40, (ends - clippedStart) * dayWidth - 10) }} className="absolute z-10 flex h-[52px] items-center gap-2 overflow-hidden rounded-xl border border-dashed border-slate-400 bg-slate-100 px-3 text-left text-slate-600 shadow-sm"><CalendarOff size={14} className="shrink-0" /><span className="min-w-0"><strong className="block truncate text-xs font-semibold">Satış dışı</strong><span className="block truncate text-[10px] leading-4 opacity-80">{entry.reason}</span></span></div>;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
