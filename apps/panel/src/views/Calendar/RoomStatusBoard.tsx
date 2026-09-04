import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, CalendarClock, Sparkles, UserRound } from "lucide-react";
import { useMemo } from "react";

import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { cn } from "../../lib/cn.js";
import { useCalendarStore } from "../../store/calendar.js";
import type { Booking } from "../../types.js";
import type { RoomCardState, RoomStatusBoardProps, RoomStatusFilter, RoomStatusSnapshot } from "./Calendar.types.js";
import { bookingStatusStyles } from "./bookingStatusStyles.js";

const activeBookingStatuses: Booking["status"][] = ["tentative", "confirmed", "checked_in"];

const stateInfo: Record<RoomCardState, { label: string; badge: string; accent: string }> = {
  occupied: { label: "Konaklıyor", badge: bookingStatusStyles.checked_in.roomBadge, accent: bookingStatusStyles.checked_in.roomCard },
  arriving: { label: "Giriş bekliyor", badge: bookingStatusStyles.confirmed.roomBadge, accent: bookingStatusStyles.confirmed.roomCard },
  available: { label: "Müsait", badge: "bg-emerald-50 text-emerald-700", accent: "border-l-emerald-500 bg-white" },
  attention: { label: "Hazır değil", badge: "bg-rose-100 text-rose-700", accent: "border-l-rose-500 bg-rose-50/30" },
};

const housekeepingLabels = {
  clean: "Temiz",
  dirty: "Kirli",
  in_progress: "Temizleniyor",
  inspected: "Kontrol edildi",
  out_of_service: "Kullanım dışı",
} as const;

const filterLabels: Record<RoomStatusFilter, string> = {
  all: "Tümü",
  occupied: "Konaklıyor",
  arriving: "Giriş bekliyor",
  available: "Müsait",
  attention: "Hazır değil",
};

const getRoomSnapshots = (todayIso: string, rooms: RoomStatusBoardProps["rooms"], bookings: Booking[]): RoomStatusSnapshot[] => rooms.map((room) => {
  const booking = bookings.find((item) => activeBookingStatuses.includes(item.status) && item.rooms.some(
    (bookingRoom) => bookingRoom.roomId === room.id && bookingRoom.checkIn <= todayIso && bookingRoom.checkOut > todayIso,
  )) ?? null;
  const bookingRoom = booking?.rooms.find((item) => item.roomId === room.id && item.checkIn <= todayIso && item.checkOut > todayIso) ?? null;

  let state: RoomCardState = "available";
  if (booking?.status === "checked_in") state = "occupied";
  else if (booking) state = "arriving";
  else if (room.housekeepingStatus === "dirty" || room.housekeepingStatus === "in_progress" || room.housekeepingStatus === "out_of_service") state = "attention";

  return { room, booking, bookingRoom, state };
});

export function RoomStatusBoard({ today, rooms, bookings, onSelectBooking, onSelectCell }: RoomStatusBoardProps) {
  const filter = useCalendarStore((state) => state.roomStatusFilter);
  const search = useCalendarStore((state) => state.roomSearch);
  const setFilter = useCalendarStore((state) => state.setRoomStatusFilter);
  const setSearch = useCalendarStore((state) => state.setRoomSearch);
  const todayIso = format(today, "yyyy-MM-dd");
  const snapshots = useMemo(() => getRoomSnapshots(todayIso, rooms, bookings), [bookings, rooms, todayIso]);
  const counts = useMemo(() => snapshots.reduce<Record<RoomStatusFilter, number>>((result, item) => {
    result.all += 1;
    result[item.state] += 1;
    return result;
  }, { all: 0, occupied: 0, arriving: 0, available: 0, attention: 0 }), [snapshots]);
  const normalizedSearch = search.trim().toLocaleLowerCase("tr-TR");
  const visibleRooms = snapshots.filter((item) => {
    if (filter !== "all" && item.state !== filter) return false;
    if (!normalizedSearch) return true;
    const guestName = item.booking?.primaryGuest ? `${item.booking.primaryGuest.firstName} ${item.booking.primaryGuest.lastName}` : "";
    return [item.room.name, item.room.roomTypeName, guestName, item.booking?.confirmationCode ?? ""]
      .some((value) => value.toLocaleLowerCase("tr-TR").includes(normalizedSearch));
  });

  return (
    <div className="flex flex-col gap-4">
      <FilterToolbar
        options={(Object.keys(filterLabels) as RoomStatusFilter[]).map((item) => ({ value: item, label: filterLabels[item], count: counts[item] }))}
        value={filter}
        onValueChange={setFilter}
        searchValue={search}
        onSearchChange={setSearch}
        searchLabel="Oda veya misafir ara"
        searchPlaceholder="Oda veya misafir ara"
      />

      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {visibleRooms.map((item) => {
          const info = stateInfo[item.state];
          const guestName = item.booking?.primaryGuest ? `${item.booking.primaryGuest.firstName} ${item.booking.primaryGuest.lastName}` : null;
          const housekeeping = item.room.housekeepingStatus ? housekeepingLabels[item.room.housekeepingStatus] : "Durum belirtilmedi";
          return (
            <button
              key={item.room.id}
              onClick={() => item.booking ? onSelectBooking(item.booking) : item.state === "available" && onSelectCell({ roomId: item.room.id, checkIn: todayIso })}
              disabled={!item.booking && item.state === "attention"}
              className={cn("focus-ring min-h-44 rounded-xl border border-l-4 border-slate-200 bg-white p-4 text-left shadow-sm transition enabled:hover:-translate-y-0.5 enabled:hover:shadow-md disabled:cursor-default", info.accent)}
            >
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="flex items-center gap-2 text-base font-semibold text-slate-900"><BedDouble size={17} className="text-teal-700" /> {item.room.name}</span>
                  <span className="mt-1 block text-xs text-slate-500">{item.room.roomTypeName}{item.room.floor ? ` · ${item.room.floor}. kat` : ""}</span>
                </span>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium", info.badge)}>{info.label}</span>
              </span>

              <span className="mt-5 block min-h-11">
                {guestName ? (
                  <>
                    <span className="flex items-center gap-2 text-sm font-medium text-slate-800"><UserRound size={15} className="text-slate-400" /> {guestName}</span>
                    <span className="mt-1.5 block text-xs text-slate-500">{item.booking?.confirmationCode}</span>
                  </>
                ) : (
                  <span className="text-sm text-slate-600">{item.state === "attention" ? "Oda satışa hazırlanmadan önce işlem gerekli." : "Yeni rezervasyon için hazır."}</span>
                )}
              </span>

              <span className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><Sparkles size={14} /> {housekeeping}</span>
                {item.bookingRoom && <span className="flex items-center gap-1.5"><CalendarClock size={14} /> Çıkış {format(new Date(`${item.bookingRoom.checkOut}T12:00:00`), "d MMM", { locale: tr })}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {visibleRooms.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Bu filtreye uyan oda bulunmuyor.</div>}
    </div>
  );
}
