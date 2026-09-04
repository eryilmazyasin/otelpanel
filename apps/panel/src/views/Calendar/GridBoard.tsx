import { format } from "date-fns";
import { tr } from "date-fns/locale";

import type { CalendarBoardProps } from "./Calendar.types.js";

export function GridBoard({ dates, rooms, bookings, onSelectBooking, onSelectCell }: CalendarBoardProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {dates.map((date) => {
        const isoDate = format(date, "yyyy-MM-dd");
        return (
          <section key={isoDate} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 mt-0 text-sm font-semibold text-slate-800">{format(date, "d MMMM EEEE", { locale: tr })}</h2>
            <div className="space-y-2">
              {rooms.map((room) => {
                const booking = bookings.find((item) => item.rooms.some((bookingRoom) => bookingRoom.roomId === room.id && bookingRoom.checkIn <= isoDate && bookingRoom.checkOut > isoDate));
                return (
                  <button key={room.id} onClick={() => booking ? onSelectBooking(booking) : onSelectCell({ roomId: room.id, checkIn: isoDate })} className="focus-ring flex w-full items-center justify-between rounded-lg border border-slate-100 p-2 text-left hover:border-teal-200 hover:bg-teal-50">
                    <span className="text-xs font-semibold text-slate-600">{room.name}</span>
                    <span className="max-w-[70%] truncate text-xs text-slate-500">{booking?.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : "Müsait"}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
