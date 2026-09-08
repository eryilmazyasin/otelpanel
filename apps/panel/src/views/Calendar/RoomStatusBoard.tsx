import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowRight, BedDouble, CalendarClock, CalendarOff, Hash, Sparkles, UserRound, UsersRound } from "lucide-react";
import { useMemo } from "react";

import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { cn } from "../../lib/cn.js";
import { useCalendarStore } from "../../store/calendar.js";
import type { Booking } from "../../types.js";
import type { RoomCardState, RoomStatusBoardProps, RoomStatusFilter, RoomStatusSnapshot } from "./Calendar.types.js";
import { bookingStatusStyles } from "./bookingStatusStyles.js";

const activeBookingStatuses: Booking["status"][] = ["confirmed", "checked_in"];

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

const housekeepingStyles = {
  clean: "bg-emerald-50 text-emerald-700",
  dirty: "bg-amber-50 text-amber-700",
  in_progress: "bg-sky-50 text-sky-700",
  inspected: "bg-teal-50 text-teal-700",
  out_of_service: "bg-rose-50 text-rose-700",
} as const;

const filterLabels: Record<RoomStatusFilter, string> = {
  all: "Tümü",
  occupied: "Konaklıyor",
  arriving: "Giriş bekliyor",
  available: "Müsait",
  attention: "Hazır değil",
};

const getRoomSnapshots = (todayIso: string, rooms: RoomStatusBoardProps["rooms"], bookings: Booking[], outOfServiceEntries: RoomStatusBoardProps["outOfServiceEntries"]): RoomStatusSnapshot[] => rooms.map((room) => {
  const booking = bookings.find((item) => activeBookingStatuses.includes(item.status) && item.rooms.some(
    (bookingRoom) => bookingRoom.roomId === room.id && bookingRoom.checkIn <= todayIso && bookingRoom.checkOut > todayIso,
  )) ?? null;
  const bookingRoom = booking?.rooms.find((item) => item.roomId === room.id && item.checkIn <= todayIso && item.checkOut > todayIso) ?? null;
  const outOfServiceEntry = outOfServiceEntries.find((entry) => entry.roomId === room.id && !entry.cancelledAt && entry.startsOn <= todayIso && entry.endsOn > todayIso) ?? null;

  let state: RoomCardState = "available";
  if (booking?.status === "checked_in") state = "occupied";
  else if (booking) state = "arriving";
  else if (outOfServiceEntry || room.housekeepingStatus === "dirty" || room.housekeepingStatus === "in_progress" || room.housekeepingStatus === "out_of_service") state = "attention";

  return { room, booking, bookingRoom, outOfServiceEntry, state };
});

export function RoomStatusBoard({ today, rooms, bookings, outOfServiceEntries, onSelectBooking, onSelectCell }: RoomStatusBoardProps) {
  const filter = useCalendarStore((state) => state.roomStatusFilter);
  const search = useCalendarStore((state) => state.roomSearch);
  const setFilter = useCalendarStore((state) => state.setRoomStatusFilter);
  const setSearch = useCalendarStore((state) => state.setRoomSearch);
  const todayIso = format(today, "yyyy-MM-dd");
  const snapshots = useMemo(() => getRoomSnapshots(todayIso, rooms, bookings, outOfServiceEntries), [bookings, outOfServiceEntries, rooms, todayIso]);
  const counts = useMemo(() => snapshots.reduce<Record<RoomStatusFilter, number>>((result, item) => {
    result.all += 1;
    result[item.state] += 1;
    return result;
  }, { all: 0, occupied: 0, arriving: 0, available: 0, attention: 0 }), [snapshots]);
  const normalizedSearch = search.trim().toLocaleLowerCase("tr-TR");
  const visibleRooms = snapshots.filter((item) => {
    if (filter !== "all" && item.state !== filter) return false;
    if (!normalizedSearch) return true;
    const guestNames = item.booking?.guests
      .filter((guest) => guest.roomId === item.room.id)
      .map((guest) => `${guest.firstName} ${guest.lastName}`) ?? [];
    return [item.room.name, item.room.roomTypeName, ...guestNames, item.booking?.confirmationCode ?? ""]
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

      <div className="grid grid-cols-[repeat(auto-fill,minmax(245px,1fr))] gap-4">
        {visibleRooms.map((item) => {
          const info = item.outOfServiceEntry ? { label: "Satış dışı", badge: "bg-slate-200 text-slate-700", accent: "border-l-slate-500 bg-slate-50/50" } : stateInfo[item.state];
          const roomGuests = item.booking?.guests.filter((guest) => guest.roomId === item.room.id) ?? [];
          const leadRoomGuest = roomGuests.find((guest) => guest.isPrimary) ?? roomGuests[0];
          const guestName = leadRoomGuest ? `${leadRoomGuest.firstName} ${leadRoomGuest.lastName}` : null;
          const guestCount = roomGuests.length;
          const housekeeping = item.room.housekeepingStatus ? housekeepingLabels[item.room.housekeepingStatus] : "Durum belirtilmedi";
          const housekeepingStyle = item.room.housekeepingStatus ? housekeepingStyles[item.room.housekeepingStatus] : "bg-slate-50 text-slate-500";
          return (
            <button
              key={item.room.id}
              onClick={() => item.booking ? onSelectBooking(item.booking) : item.state === "available" && onSelectCell({ roomId: item.room.id, checkIn: todayIso })}
              disabled={!item.booking && item.state === "attention"}
              className={cn("focus-ring group min-h-52 overflow-hidden rounded-2xl border border-l-4 border-slate-200 bg-white p-0 text-left shadow-sm shadow-slate-200/60 transition enabled:hover:-translate-y-0.5 enabled:hover:border-slate-300 enabled:hover:shadow-md disabled:cursor-default", info.accent)}
            >
              <span className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
                <span>
                  <span className="flex items-center gap-2 text-base font-semibold text-slate-950"><BedDouble size={17} className="text-teal-700" /> Oda {item.room.name}</span>
                  <span className="mt-1.5 block text-xs text-slate-500">{item.room.roomTypeName}{item.room.floor ? ` · ${item.room.floor}. kat` : ""}</span>
                </span>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide", info.badge)}>{info.label}</span>
              </span>

              <span className="mx-4 block min-h-[66px] rounded-xl border border-slate-100 bg-white/70 px-3 py-3">
                {guestName ? (
                  <>
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <UserRound size={15} className="shrink-0 text-slate-400" />
                      <span className="min-w-0 truncate">{guestName}</span>
                      {guestCount > 1 && <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-1.5 py-1 text-[10px] font-medium text-slate-600"><UsersRound size={11} />{guestCount} misafir</span>}
                    </span>
                    <span className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500"><Hash size={12} />{item.booking?.confirmationCode}</span>
                  </>
                ) : (
                  <span className={cn("flex h-full min-h-10 items-center text-sm leading-5", item.booking ? "font-medium text-amber-700" : "text-slate-600")}>{item.booking ? "Misafir atanmamış" : item.outOfServiceEntry ? item.outOfServiceEntry.reason : item.state === "attention" ? "Oda satışa açılmadan önce işlem gerekli." : "Yeni rezervasyon için hazır."}</span>
                )}
              </span>

              <span className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 bg-white/60 px-4 py-3 text-xs text-slate-500">
                <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium", housekeepingStyle)}><Sparkles size={13} /> {housekeeping}</span>
                {item.bookingRoom ? (
                  <span className="flex items-center gap-1.5 whitespace-nowrap"><CalendarClock size={14} /> Çıkış {format(new Date(`${item.bookingRoom.checkOut}T12:00:00`), "d MMM", { locale: tr })}</span>
                ) : item.outOfServiceEntry ? (
                  <span className="flex items-center gap-1.5 whitespace-nowrap"><CalendarOff size={14} /> {format(new Date(`${item.outOfServiceEntry.endsOn}T12:00:00`), "d MMM", { locale: tr })} tarihinde açılır</span>
                ) : item.state === "available" ? (
                  <span className="flex items-center gap-1 font-medium text-teal-700 opacity-0 transition group-hover:opacity-100">Rezervasyon ekle <ArrowRight size={13} /></span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {visibleRooms.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Bu filtreye uyan oda bulunmuyor.</div>}
    </div>
  );
}
