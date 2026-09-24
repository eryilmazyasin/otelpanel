import { differenceInCalendarDays, format, isSameDay, isWeekend } from "date-fns";
import { CalendarOff, CircleAlert, Plus, UsersRound } from "lucide-react";
import { tr } from "date-fns/locale";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "../../lib/cn.js";
import type { CalendarBoardProps } from "./Calendar.types.js";
import type { TapeChartTooltipPosition } from "./TapeChart.types.js";
import { getBookingArrivalAttention } from "./bookingArrival.js";
import { bookingStatusStyles, outOfServiceStyles } from "./bookingStatusStyles.js";
import { getTapeChartFocusedScrollLeft, getTapeChartLaneLayout } from "./tapeChartLayout.js";

const dayWidth = 160;
const labelWidth = 168;

const formatNightlyRate = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format(Number(amountMinor) / 100);

export function TapeChart({ dates, businessDate, rooms, bookings, outOfServiceEntries, onSelectBooking, onSelectCell }: CalendarBoardProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [activeTooltip, setActiveTooltip] = useState<TapeChartTooltipPosition | null>(null);
  const firstDate = dates[0];

  const showTooltip = (target: HTMLElement, id: string) => {
    const bounds = target.getBoundingClientRect();
    const above = bounds.top >= 128 || window.innerHeight - bounds.bottom < 128;
    setActiveTooltip({
      id,
      left: Math.max(8, Math.min(bounds.left, window.innerWidth - 264)),
      top: above ? bounds.top - 8 : bounds.bottom + 8,
      above,
    });
  };

  useLayoutEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    const focusedDayIndex = dates.findIndex((date) => format(date, "yyyy-MM-dd") === businessDate);
    if (!scrollContainer || focusedDayIndex === -1) return;

    scrollContainer.scrollLeft = getTapeChartFocusedScrollLeft(focusedDayIndex, dates.length, scrollContainer.clientWidth, dayWidth, labelWidth);
  }, [businessDate, dates]);

  if (!firstDate) return null;

  return (
    <div ref={scrollContainerRef} onScroll={() => setActiveTooltip(null)} className="calendar-scrollbar h-fit max-h-[calc(100dvh-16.5rem)] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/60">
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
        {rooms.length === 0 && Array.from({ length: 3 }, (_, rowIndex) => (
          <div key={rowIndex} aria-hidden="true" className="flex h-[72px] border-b border-slate-100 last:border-0">
            <div style={{ width: labelWidth }} className="sticky left-0 z-20 flex shrink-0 flex-col justify-center gap-2 border-r border-slate-200 bg-slate-50 px-4">
              <span className="h-3 w-20 rounded bg-slate-200" />
              <span className="h-2 w-14 rounded bg-slate-100" />
            </div>
            {dates.map((date) => <div key={date.toISOString()} style={{ width: dayWidth }} className={cn("shrink-0 border-r border-slate-100 bg-slate-50/40", isWeekend(date) && "bg-slate-100/60")} />)}
          </div>
        ))}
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
              {dates.map((date, dateIndex) => {
                const cellIsUnavailable = visibleOutOfServiceEntries.some(({ starts, ends }) => starts <= dateIndex && ends > dateIndex)
                  || visibleRoomBookings.some(({ booking, bookingRoom, starts, ends }) => booking.status !== "cancelled" && booking.status !== "no_show" && bookingRoom.occupancyStatus !== "checked_out" && starts <= dateIndex && ends > dateIndex);
                return <button
                  key={date.toISOString()}
                  style={{ width: dayWidth }}
                  onClick={() => onSelectCell({ roomId: room.id, checkIn: format(date, "yyyy-MM-dd") })}
                  disabled={cellIsUnavailable}
                  className={cn("focus-ring group/cell grid shrink-0 place-items-center border-r border-slate-100 transition", cellIsUnavailable ? "cursor-default" : "hover:bg-teal-50/70", isWeekend(date) && "bg-slate-50/50", isSameDay(date, new Date()) && "bg-teal-50/40")}
                  aria-label={`${room.name}, ${format(date, "d MMMM", { locale: tr })}${cellIsUnavailable ? ", dolu" : ""}`}
                >{!cellIsUnavailable && <Plus size={15} className="text-teal-600 opacity-0 transition group-hover/cell:opacity-60" />}</button>;
              })}
              {visibleRoomBookings.map(({ booking, bookingRoom, starts, ends }) => {
                const nights = differenceInCalendarDays(new Date(`${bookingRoom.checkOut}T00:00:00`), new Date(`${bookingRoom.checkIn}T00:00:00`));
                const nightlyRate = Number(bookingRoom.nightlyRateMinor);
                const roomGuests = booking.guests.filter((guest) => guest.roomId === bookingRoom.roomId);
                const leadRoomGuest = roomGuests.find((guest) => guest.isPrimary) ?? roomGuests[0] ?? booking.primaryGuest;
                const guestCount = roomGuests.length;
                const arrivalAttention = bookingRoom.occupancyStatus === "checked_in" ? getBookingArrivalAttention(booking, businessDate) : null;
                const clippedStart = Math.max(0, starts);
                const lane = laneByBookingRoomId.get(bookingRoom.id) ?? 0;
                const status = booking.status === "cancelled" || booking.status === "no_show" ? booking.status : bookingRoom.occupancyStatus;
                const statusStyle = bookingStatusStyles[status];
                const cardWidth = Math.max(40, (ends - clippedStart) * dayWidth - 10);
                const guestName = leadRoomGuest ? `${leadRoomGuest.firstName} ${leadRoomGuest.lastName}` : "Misafir atanmamış";
                const totalAmount = nightlyRate * nights;
                const tooltipId = `booking-tooltip-${bookingRoom.id}`;
                return (
                  <div
                    key={bookingRoom.id}
                    style={{ left: labelWidth + clippedStart * dayWidth + 5, top: laneTop(lane), width: cardWidth, height: booking.status === "cancelled" ? 36 : 52 }}
                    onMouseEnter={(event) => showTooltip(event.currentTarget, tooltipId)}
                    onMouseLeave={() => setActiveTooltip(null)}
                    onFocus={(event) => showTooltip(event.currentTarget, tooltipId)}
                    onBlur={() => setActiveTooltip(null)}
                    className="absolute z-10 hover:z-40 focus-within:z-40"
                  >
                    <button
                      onClick={() => { setActiveTooltip(null); onSelectBooking(booking); }}
                      aria-describedby={tooltipId}
                      aria-label={`${guestName}, ${statusStyle.label}, ${guestCount} misafir, ${nights} gece`}
                      className={cn(
                        "focus-ring h-full w-full overflow-hidden rounded-xl border text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                        cardWidth < 84 ? "grid place-items-center px-0" : "px-3",
                        statusStyle.tape,
                        booking.status === "cancelled" && "opacity-50",
                      )}
                    >
                      {cardWidth < 84 ? <i className={cn("size-2.5 rounded-full ring-4", statusStyle.dot, statusStyle.dotRing)} /> : <>
                        <span className={cn("flex min-w-0 items-center gap-1.5", booking.status === "cancelled" ? "h-full leading-none" : "leading-5")}>
                          <span className="min-w-0 truncate text-xs font-semibold">{guestName}</span>
                          {cardWidth >= 220 && guestCount > 1 && <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[9px] font-semibold"><UsersRound size={10} />{guestCount}</span>}
                          {booking.status === "cancelled" && <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-white/65 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"><i className={cn("size-1.5 rounded-full", statusStyle.dot)} />{statusStyle.compactLabel}</span>}
                        </span>
                        {booking.status !== "cancelled" && <span className="flex min-w-0 items-center gap-1 truncate text-[10px] leading-4">
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold uppercase tracking-wide"><i className={cn("size-1.5 rounded-full", statusStyle.dot)} />{statusStyle.compactLabel}</span>
                          {cardWidth >= 360 && arrivalAttention && <span className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 font-medium",
                            arrivalAttention.kind === "overdue" ? "bg-orange-100 text-orange-800" : "bg-amber-100 text-amber-800",
                          )}><CircleAlert size={10} />{arrivalAttention.label}</span>}
                          {cardWidth >= 220 && <span className="truncate opacity-75">{nights} gece{cardWidth >= 300 && nightlyRate > 0 ? ` · ${formatNightlyRate(bookingRoom.nightlyRateMinor, booking.currency)}/gece` : ""}</span>}
                        </span>}
                      </>}
                    </button>
                    {activeTooltip?.id === tooltipId && createPortal(<span id={tooltipId} role="tooltip" style={{ left: activeTooltip.left, top: activeTooltip.top }} className={cn("pointer-events-none fixed z-[60] w-64 rounded-xl bg-slate-950 px-3 py-2.5 text-left text-xs text-white shadow-xl", activeTooltip.above && "-translate-y-full")}>
                      <strong className="block truncate text-sm font-semibold">{guestName}</strong>
                      <span className="mt-1 block text-slate-300">Oda {room.name} · {format(new Date(`${bookingRoom.checkIn}T12:00:00`), "d MMM", { locale: tr })}–{format(new Date(`${bookingRoom.checkOut}T12:00:00`), "d MMM", { locale: tr })}</span>
                      <span className="mt-1 block">{nights} gece{nightlyRate > 0 ? ` · Toplam ${formatNightlyRate(String(totalAmount), booking.currency)}` : ""}</span>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 font-medium"><i className={cn("size-2 rounded-full", statusStyle.dot)} />{statusStyle.label}</span>
                    </span>, document.body)}
                  </div>
                );
              })}
              {visibleOutOfServiceEntries.map(({ entry, starts, ends }) => {
                const clippedStart = Math.max(0, starts);
                const lane = laneByBookingRoomId.get(`out-of-service:${entry.id}`) ?? 0;
                const cardWidth = Math.max(40, (ends - clippedStart) * dayWidth - 10);
                const tooltipId = `out-of-service-tooltip-${entry.id}`;
                return <div key={entry.id} style={{ left: labelWidth + clippedStart * dayWidth + 5, top: laneTop(lane), width: cardWidth }} onMouseEnter={(event) => showTooltip(event.currentTarget, tooltipId)} onMouseLeave={() => setActiveTooltip(null)} className="absolute z-10 h-[52px] hover:z-40"><div className={cn("flex h-full items-center overflow-hidden rounded-xl border text-left shadow-sm", cardWidth < 84 ? "justify-center px-0" : "gap-2 px-3", outOfServiceStyles.tape)}><CalendarOff size={16} className="shrink-0 text-slate-700" />{cardWidth >= 84 && <span className="min-w-0"><strong className="block truncate text-xs font-bold uppercase tracking-wide">{outOfServiceStyles.compactLabel}</strong>{cardWidth >= 240 && <span className="block truncate text-[10px] leading-4 text-slate-600">{entry.reason}</span>}</span>}</div>{activeTooltip?.id === tooltipId && createPortal(<span id={tooltipId} role="tooltip" style={{ left: activeTooltip.left, top: activeTooltip.top }} className={cn("pointer-events-none fixed z-[60] w-64 rounded-xl bg-slate-950 px-3 py-2.5 text-left text-xs text-white shadow-xl", activeTooltip.above && "-translate-y-full")}><strong className="block text-sm font-semibold">{outOfServiceStyles.label}</strong><span className="mt-1 block text-slate-300">Oda {room.name} · {entry.startsOn}–{entry.endsOn}</span><span className="mt-1 block leading-5">{entry.reason}</span></span>, document.body)}</div>;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
