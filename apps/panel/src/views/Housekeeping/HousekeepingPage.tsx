import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, Check, CircleAlert, History, LoaderCircle, RefreshCw } from "lucide-react";
import { useState } from "react";

import { getBusinessDate, type HousekeepingCleaningStatus, type HousekeepingStatus, type RoomOutOfService, type SameDayTurnoverSummary } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Room } from "../../types.js";
import { HousekeepingHistoryDrawer } from "./HousekeepingHistoryDrawer.js";
import type { HousekeepingFilter } from "./Housekeeping.types.js";

const statusInfo: Record<HousekeepingStatus, { label: string; className: string }> = {
  clean: { label: "Temiz", className: "bg-teal-50 text-teal-700 border-teal-200" },
  dirty: { label: "Kirli", className: "bg-orange-50 text-orange-800 border-orange-200" },
  in_progress: { label: "Temizleniyor", className: "bg-teal-50 text-teal-700 border-teal-200" },
  inspected: { label: "Kontrol edildi", className: "bg-teal-50 text-teal-700 border-teal-200" },
  out_of_service: { label: "Eski kullanım dışı", className: "bg-slate-100 text-slate-600 border-slate-200" },
};
const cleaningStatuses: HousekeepingCleaningStatus[] = ["dirty", "in_progress", "clean", "inspected"];
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });
const formatUpdateTime = (date: string, timeZone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
}).format(new Date(date));

export function HousekeepingPage() {
  const session = useAuthStore((state) => state.session);
  const property = session?.property;
  const propertyId = property?.id;
  const [filter, setFilter] = useState<HousekeepingFilter>("all");
  const [search, setSearch] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [historyRoom, setHistoryRoom] = useState<Room | null>(null);
  const queryClient = useQueryClient();
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const outOfServiceQuery = useQuery({
    queryKey: ["room-out-of-service", propertyId],
    queryFn: () => apiRequest<RoomOutOfService[]>(`/rooms/out-of-service?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const turnoverQuery = useQuery({
    queryKey: ["room-turnovers", propertyId],
    queryFn: () => apiRequest<SameDayTurnoverSummary>(`/rooms/same-day-turnovers?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const mutation = useMutation({
    mutationFn: ({ roomId, status, note }: { roomId: string; status: HousekeepingCleaningStatus; note: string | null }) => apiRequest(`/rooms/${roomId}/housekeeping-status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note }),
    }),
    onMutate: async ({ roomId, status, note }) => {
      await queryClient.cancelQueries({ queryKey: ["rooms", propertyId] });
      const previousRooms = queryClient.getQueryData<Room[]>(["rooms", propertyId]);
      queryClient.setQueryData<Room[]>(["rooms", propertyId], (current = []) => current.map((room) => (
        room.id === roomId ? {
          ...room,
          housekeepingStatus: status,
          housekeepingNote: note,
          housekeepingUpdatedAt: new Date().toISOString(),
          housekeepingChangedByName: session?.user.name ?? null,
        } : room
      )));
      return { previousRooms };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousRooms) queryClient.setQueryData(["rooms", propertyId], context.previousRooms);
    },
    onSettled: async () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] }),
      queryClient.invalidateQueries({ queryKey: ["room-turnovers", propertyId] }),
    ]),
  });
  const rooms = roomsQuery.data ?? [];
  const businessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const activeOutOfServiceByRoomId = new Map((outOfServiceQuery.data ?? [])
    .filter((entry) => !entry.cancelledAt && entry.startsOn <= businessDate && entry.endsOn > businessDate)
    .map((entry) => [entry.roomId, entry]));
  const turnoverByRoomId = new Map((turnoverQuery.data?.rooms ?? []).map((room) => [room.roomId, room]));
  const counts = rooms.reduce<Record<HousekeepingFilter, number>>((result, room) => {
    const status = room.housekeepingStatus ?? "clean";
    result.all += 1;
    result[status] += 1;
    if (activeOutOfServiceByRoomId.has(room.id)) result.sales_out += 1;
    if (turnoverByRoomId.has(room.id)) result.turnover += 1;
    return result;
  }, { all: 0, clean: 0, dirty: 0, in_progress: 0, inspected: 0, out_of_service: 0, sales_out: 0, turnover: 0 });
  const filterItems: HousekeepingFilter[] = ["all", "turnover", "dirty", "in_progress", "clean", "inspected", "sales_out", "out_of_service"];
  const normalizedSearch = search.trim().toLocaleLowerCase("tr-TR");
  const visibleRooms = rooms.filter((room) => {
    const status = room.housekeepingStatus ?? "clean";
    if (filter === "sales_out" && !activeOutOfServiceByRoomId.has(room.id)) return false;
    if (filter === "turnover" && !turnoverByRoomId.has(room.id)) return false;
    if (filter !== "all" && filter !== "sales_out" && filter !== "turnover" && status !== filter) return false;
    if (!normalizedSearch) return true;
    return [room.name, room.roomTypeName, room.floor ?? ""]
      .some((value) => value.toLocaleLowerCase("tr-TR").includes(normalizedSearch));
  }).sort((left, right) => {
    const getPriority = (room: Room) => {
      if (!turnoverByRoomId.has(room.id)) return 2;
      return ["clean", "inspected"].includes(room.housekeepingStatus ?? "clean") ? 1 : 0;
    };
    return getPriority(left) - getPriority(right) || left.name.localeCompare(right.name, "tr");
  });

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <PageHeader className="mb-4" eyebrow="Günlük operasyon" title="Kat hizmetleri" description="Çıkış yapan odaları takip edin ve temizlik durumunu tek dokunuşla güncelleyin." icon={<BedDouble size={21} />} />
      <div className="mb-4">
        <FilterToolbar
          options={filterItems.map((item) => ({ value: item, label: item === "all" ? "Tümü" : item === "turnover" ? "Öncelikli dönüş" : item === "sales_out" ? "Satış dışı" : statusInfo[item].label, count: counts[item] }))}
          value={filter}
          onValueChange={setFilter}
          filterLabel="Kat hizmetleri filtresi"
          compactFilterLabel="Odalar"
          countNoun="oda"
          searchValue={search}
          onSearchChange={setSearch}
          searchLabel="Oda ara"
          searchPlaceholder="Oda ara"
        />
      </div>
      {roomsQuery.isLoading && <LoadingState label="Odalar yükleniyor…" className="min-h-64" />}
      {roomsQuery.error && <ErrorState message={<>Odalar yüklenemedi: {roomsQuery.error.message}</>} onAction={() => roomsQuery.refetch()} />}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2.5">
        {visibleRooms.map((room) => {
          const status = room.housekeepingStatus ?? "clean";
          const outOfServiceEntry = activeOutOfServiceByRoomId.get(room.id);
          const turnover = turnoverByRoomId.get(room.id);
          const isTurnoverReady = turnover && ["clean", "inspected"].includes(status);
          const noteDraft = Object.hasOwn(noteDrafts, room.id) ? noteDrafts[room.id] ?? "" : room.housekeepingNote ?? "";
          const isUpdating = mutation.isPending && mutation.variables?.roomId === room.id;
          const hasError = mutation.isError && mutation.variables?.roomId === room.id;
          const updateStatus = (nextStatus: HousekeepingCleaningStatus) => {
            if (nextStatus !== status && !isUpdating) {
              mutation.mutate({ roomId: room.id, status: nextStatus, note: noteDraft.trim() || null }, {
                onSuccess: () => setNoteDrafts((current) => {
                  const next = { ...current };
                  delete next[room.id];
                  return next;
                }),
              });
            }
          };
          return (
            <article key={room.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div><p className="m-0 flex items-center gap-1.5 text-base font-semibold text-slate-900"><BedDouble size={15} className="text-teal-700" /> {room.name}</p><p className="mb-0 mt-0.5 text-[11px] text-slate-500">{room.roomTypeName}{room.floor ? ` · ${room.floor}. kat` : ""}</p></div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", statusInfo[status].className)}>{statusInfo[status].label}</span>
                  {turnover && <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", isTurnoverReady ? "border-teal-200 bg-teal-50 text-teal-700" : "border-orange-200 bg-orange-50 text-orange-800")}><RefreshCw size={10} /> {isTurnoverReady ? "Dönüşe hazır" : "Öncelikli dönüş"}</span>}
                  {outOfServiceEntry && <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">Satış dışı</span>}
                </div>
              </div>
              {turnover && <p className="mb-0 mt-2 rounded-md bg-orange-50/70 px-2.5 py-2 text-[11px] leading-4 text-orange-900">Bugün çıkış + yeni giriş · Geliş {turnover.arrivalConfirmationCode}</p>}
              {outOfServiceEntry && <p className="mb-0 mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-600"><span className="font-medium text-slate-700">{outOfServiceEntry.reason}</span> · {formatDate(outOfServiceEntry.endsOn)} tarihinde satışa açılır</p>}
              <label className="mt-3 block text-[11px] font-medium text-slate-500">Operasyon notu <span className="font-normal text-slate-400">(isteğe bağlı)</span><input value={noteDraft} onChange={(event) => setNoteDrafts((current) => ({ ...current, [room.id]: event.target.value }))} maxLength={500} disabled={isUpdating} placeholder="Kısa bir not ekleyin" className="focus-ring mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs font-normal text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50 lg:h-8" /></label>
              <div className="mt-1.5 flex min-h-7 items-center justify-between gap-2">
                {room.housekeepingUpdatedAt ? <p className="m-0 text-[10px] text-slate-400">Son güncelleme: {formatUpdateTime(room.housekeepingUpdatedAt, property?.timezone ?? "Europe/Istanbul")} · {room.housekeepingChangedByName ?? "Sistem"}</p> : <span />}
                <Button size="sm" variant="ghost" className="h-10 shrink-0 px-2 text-xs lg:h-7" onClick={() => setHistoryRoom(room)}><History size={13} /> Geçmiş</Button>
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                <div className="min-w-0 flex-1">
                  <Select value={status} disabled={isUpdating} onValueChange={(value) => updateStatus(value as HousekeepingCleaningStatus)} options={[...(status === "out_of_service" ? [{ value: status, label: statusInfo[status].label, disabled: true }] : []), ...cleaningStatuses.map((item) => ({ value: item, label: statusInfo[item].label }))]} ariaLabel={`${room.name} temizlik durumunu değiştir`} size="sm" className="rounded-full border-slate-200 bg-slate-50/50 hover:border-slate-300" />
                </div>
                <Button size="sm" variant={status === "clean" ? "secondary" : "primary"} className={cn("rounded-full", status === "clean" && "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-100/70")} disabled={isUpdating} onClick={() => updateStatus(status === "clean" ? "inspected" : "clean")}>
                  {isUpdating ? <LoaderCircle className="animate-spin" size={14} /> : <Check size={14} />}
                  {status === "clean" ? "Kontrol et" : "Temiz"}
                </Button>
              </div>
              {hasError && <p className="mb-0 mt-2 flex items-center gap-1.5 text-xs text-red-600"><CircleAlert size={13} /> {mutation.error.message}</p>}
            </article>
          );
        })}
      </div>
      {!roomsQuery.isLoading && !roomsQuery.error && visibleRooms.length === 0 && <EmptyState title="Bu durumda oda bulunmuyor" description="Aramayı veya durum filtresini değiştirerek diğer odaları görüntüleyin." icon={<BedDouble size={28} />} />}
      <HousekeepingHistoryDrawer room={historyRoom} open={Boolean(historyRoom)} onOpenChange={(open) => { if (!open) setHistoryRoom(null); }} timezone={property?.timezone ?? "Europe/Istanbul"} />
    </PageContainer>
  );
}
