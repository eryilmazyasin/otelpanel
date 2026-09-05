import { differenceInCalendarDays, format, isSameDay } from "date-fns";
import { CircleAlert } from "lucide-react";
import { tr } from "date-fns/locale";

import { cn } from "../../lib/cn.js";
import type { CalendarBoardProps } from "./Calendar.types.js";
import { getBookingArrivalAttention } from "./bookingArrival.js";
import { bookingStatusStyles } from "./bookingStatusStyles.js";

const dayWidth = 112;
const labelWidth = 120;

const formatNightlyRate = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format(Number(amountMinor) / 100);

export function TapeChart({ dates, businessDate, rooms, bookings, onSelectBooking, onSelectCell }: CalendarBoardProps) {
  const firstDate = dates[0];
  if (!firstDate) return null;

  return (
    <div className="calendar-scrollbar max-h-[calc(100dvh-15rem)] overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div style={{ minWidth: labelWidth + dates.length * dayWidth }}>
        <div className="sticky top-0 z-30 flex h-14 border-b border-slate-200 bg-white">
          <div style={{ width: labelWidth }} className="sticky left-0 top-0 z-40 flex shrink-0 items-center border-r border-slate-200 bg-white px-4 text-xs font-semibold uppercase tracking-wide text-slate-500 shadow-[2px_0_0_0_rgb(226_232_240/0.7)]">Odalar</div>
          {dates.map((date) => (
            <div key={date.toISOString()} style={{ width: dayWidth }} className={cn("shrink-0 border-r border-slate-100 px-3 py-2 text-center", isSameDay(date, new Date()) && "bg-teal-50") }>
              <span className="block text-[11px] uppercase text-slate-400">{format(date, "EEE", { locale: tr })}</span>
              <span className="text-sm font-semibold text-slate-700">{format(date, "d MMM", { locale: tr })}</span>
            </div>
          ))}
        </div>
        {rooms.map((room) => {
          const roomBookings = bookings.flatMap((booking) => booking.rooms.filter((item) => item.roomId === room.id).map((item) => ({ booking, room: item })));
          return (
            <div key={room.id} className="relative flex h-16 border-b border-slate-100 last:border-0">
              <div style={{ width: labelWidth }} className="sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-slate-200 bg-white px-4 shadow-[2px_0_0_0_rgb(226_232_240/0.7)]">
                <span className="text-sm font-semibold text-slate-800">{room.name}</span>
                <span className="text-[11px] text-slate-400">{room.roomTypeName}</span>
              </div>
              {dates.map((date) => (
                <button
                  key={date.toISOString()}
                  style={{ width: dayWidth }}
                  onClick={() => onSelectCell({ roomId: room.id, checkIn: format(date, "yyyy-MM-dd") })}
                  className={cn("focus-ring shrink-0 border-r border-slate-100 hover:bg-teal-50/50", isSameDay(date, new Date()) && "bg-teal-50/40")}
                  aria-label={`${room.name}, ${format(date, "d MMMM", { locale: tr })}`}
                />
              ))}
              {roomBookings.map(({ booking, room: bookingRoom }) => {
                const starts = Math.max(0, differenceInCalendarDays(new Date(`${bookingRoom.checkIn}T00:00:00`), firstDate));
                const ends = Math.min(dates.length, differenceInCalendarDays(new Date(`${bookingRoom.checkOut}T00:00:00`), firstDate));
                const nights = differenceInCalendarDays(new Date(`${bookingRoom.checkOut}T00:00:00`), new Date(`${bookingRoom.checkIn}T00:00:00`));
                const nightlyRate = Number(bookingRoom.nightlyRateMinor);
                const arrivalAttention = getBookingArrivalAttention(booking, businessDate);
                if (ends <= 0 || starts >= dates.length) return null;
                const clippedStart = Math.max(0, starts);
                return (
                  <button
                    key={bookingRoom.id}
                    onClick={() => onSelectBooking(booking)}
                    style={{ left: labelWidth + clippedStart * dayWidth + 5, width: Math.max(40, (ends - clippedStart) * dayWidth - 10) }}
                    className={cn(
                      "focus-ring absolute top-2 z-10 h-12 overflow-hidden rounded-lg border px-3 text-left shadow-sm",
                      bookingStatusStyles[booking.status].tape,
                    )}
                  >
                    <span className="block truncate text-xs font-semibold">{booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode}</span>
                    <span className="flex items-center gap-1 truncate text-[10px]">
                      {arrivalAttention && <span className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 font-medium",
                        arrivalAttention.kind === "overdue" ? "bg-orange-100 text-orange-800" : "bg-amber-100 text-amber-800",
                      )}><CircleAlert size={10} />{arrivalAttention.label}</span>}
                      <span className="truncate opacity-75">{nights} gece{nightlyRate > 0 ? ` · ${formatNightlyRate(bookingRoom.nightlyRateMinor, booking.currency)}/gece` : ""}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
