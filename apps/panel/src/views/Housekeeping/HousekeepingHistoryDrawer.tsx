import { useQuery } from "@tanstack/react-query";
import { Clock3 } from "lucide-react";

import type { HousekeepingStatus, RoomHousekeepingHistoryEntry } from "@otelpanel/contracts";

import { Drawer } from "../../components/ui/Drawer.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import type { HousekeepingHistoryDrawerProps } from "./HousekeepingHistoryDrawer.types.js";

const statusLabels: Record<HousekeepingStatus, string> = {
  clean: "Temiz",
  dirty: "Kirli",
  in_progress: "Temizleniyor",
  inspected: "Kontrol edildi",
  out_of_service: "Eski kullanım dışı",
};

const formatDateTime = (date: string, timeZone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
}).format(new Date(date));

export function HousekeepingHistoryDrawer({ room, open, onOpenChange, timezone }: HousekeepingHistoryDrawerProps) {
  const historyQuery = useQuery({
    queryKey: ["housekeeping-history", room?.id],
    queryFn: () => apiRequest<RoomHousekeepingHistoryEntry[]>(`/rooms/${room?.id}/housekeeping-history`),
    enabled: open && Boolean(room),
  });

  return (
    <Drawer title={`${room?.name ?? "Oda"} temizlik geçmişi`} description="Son 20 durum değişikliği" open={open} onOpenChange={onOpenChange}>
      {historyQuery.isPending && <LoadingState embedded className="min-h-32 p-4" label="Geçmiş yükleniyor…" />}
      {historyQuery.error && <ErrorState message={historyQuery.error.message} onAction={() => { void historyQuery.refetch(); }} />}
      {historyQuery.data?.length === 0 && <p className="my-8 text-center text-sm text-slate-500">Bu oda için kayıtlı temizlik hareketi bulunmuyor.</p>}
      {historyQuery.data && historyQuery.data.length > 0 && (
        <ol className="m-0 divide-y divide-slate-100 p-0">
          {historyQuery.data.map((entry) => (
            <li key={entry.id} className="relative list-none py-4 pl-7">
              <Clock3 aria-hidden="true" size={15} className="absolute left-0 top-[19px] text-teal-600" />
              <p className="m-0 text-sm font-medium text-slate-800">{entry.fromStatus ? statusLabels[entry.fromStatus] : "Başlangıç"} → {statusLabels[entry.toStatus]}</p>
              {entry.note && <p className="mb-0 mt-1 text-xs leading-5 text-slate-600">{entry.note}</p>}
              <p className="mb-0 mt-1 text-[11px] text-slate-400">{formatDateTime(entry.createdAt, timezone)} · {entry.actorName}</p>
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}
