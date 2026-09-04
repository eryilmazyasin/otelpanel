import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";

import type { HousekeepingStatus } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Room } from "../../types.js";
import type { HousekeepingFilter } from "./Housekeeping.types.js";

const statusInfo: Record<HousekeepingStatus, { label: string; className: string }> = {
  clean: { label: "Temiz", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  dirty: { label: "Kirli", className: "bg-amber-50 text-amber-800 border-amber-200" },
  in_progress: { label: "Temizleniyor", className: "bg-blue-50 text-blue-700 border-blue-200" },
  inspected: { label: "Kontrol edildi", className: "bg-teal-50 text-teal-700 border-teal-200" },
  out_of_service: { label: "Kullanım dışı", className: "bg-slate-100 text-slate-600 border-slate-200" },
};

export function HousekeepingPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id);
  const [filter, setFilter] = useState<HousekeepingFilter>("all");
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const mutation = useMutation({
    mutationFn: ({ roomId, status }: { roomId: string; status: HousekeepingStatus }) => apiRequest(`/rooms/${roomId}/housekeeping-status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] }),
  });
  const rooms = roomsQuery.data ?? [];
  const counts = rooms.reduce<Record<HousekeepingFilter, number>>((result, room) => {
    const status = room.housekeepingStatus ?? "clean";
    result.all += 1;
    result[status] += 1;
    return result;
  }, { all: 0, clean: 0, dirty: 0, in_progress: 0, inspected: 0, out_of_service: 0 });
  const filterItems: HousekeepingFilter[] = ["all", "dirty", "in_progress", "clean", "inspected", "out_of_service"];
  const normalizedSearch = search.trim().toLocaleLowerCase("tr-TR");
  const visibleRooms = rooms.filter((room) => {
    const status = room.housekeepingStatus ?? "clean";
    if (filter !== "all" && status !== filter) return false;
    if (!normalizedSearch) return true;
    return [room.name, room.roomTypeName, room.floor ?? ""]
      .some((value) => value.toLocaleLowerCase("tr-TR").includes(normalizedSearch));
  });

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-6">
        <p className="mb-1 text-sm font-medium text-teal-700">Günlük operasyon</p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Kat hizmetleri</h1>
        <p className="mb-0 mt-2 text-sm text-slate-500">Çıkış yapan odaları takip edin ve temizlik durumunu tek dokunuşla güncelleyin.</p>
      </div>
      <div className="mb-5">
        <FilterToolbar
          options={filterItems.map((item) => ({ value: item, label: item === "all" ? "Tümü" : statusInfo[item].label, count: counts[item] }))}
          value={filter}
          onValueChange={setFilter}
          searchValue={search}
          onSearchChange={setSearch}
          searchLabel="Oda ara"
          searchPlaceholder="Oda ara"
        />
      </div>
      {roomsQuery.isLoading && <p className="text-sm text-slate-500">Odalar yükleniyor…</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {visibleRooms.map((room) => {
          const status = room.housekeepingStatus ?? "clean";
          return (
            <article key={room.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div><p className="m-0 text-xl font-semibold text-slate-900">{room.name}</p><p className="mb-0 mt-1 text-xs text-slate-500">{room.roomTypeName}{room.floor ? ` · ${room.floor}. kat` : ""}</p></div>
                <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", statusInfo[status].className)}>{statusInfo[status].label}</span>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2">
                {status === "dirty" && <Button className="col-span-2 h-12" onClick={() => mutation.mutate({ roomId: room.id, status: "in_progress" })}><Sparkles size={17} /> Temizliğe başla</Button>}
                {status === "in_progress" && <Button className="col-span-2 h-12" onClick={() => mutation.mutate({ roomId: room.id, status: "clean" })}><Check size={17} /> Temiz tamamla</Button>}
                {status === "clean" && <Button variant="secondary" className="col-span-2 h-12" onClick={() => mutation.mutate({ roomId: room.id, status: "inspected" })}><Check size={17} /> Kontrol edildi</Button>}
                {(status === "inspected" || status === "out_of_service") && <Button variant="secondary" className="col-span-2" onClick={() => mutation.mutate({ roomId: room.id, status: "clean" })}>Temiz olarak işaretle</Button>}
              </div>
              {mutation.isPending && <p className="mb-0 mt-3 flex items-center gap-2 text-xs text-slate-400"><LoaderCircle className="animate-spin" size={13} /> Güncelleniyor</p>}
              {mutation.error && <p className="mb-0 mt-3 flex items-center gap-2 text-xs text-red-600"><CircleAlert size={13} /> {mutation.error.message}</p>}
            </article>
          );
        })}
      </div>
      {!roomsQuery.isLoading && visibleRooms.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Bu durumda oda bulunmuyor.</div>}
    </PageContainer>
  );
}
