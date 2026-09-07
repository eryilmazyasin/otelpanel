import { useQuery } from "@tanstack/react-query";
import { CalendarCheck2, ChevronRight } from "lucide-react";
import { useDeferredValue, useState } from "react";

import type { BookingOperation } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingOperationKindInfo, formatBookingOperationDate } from "../Calendar/bookingOperationPresentation.js";
import type { OperationsFilter } from "./Operations.types.js";
import { getOperationsList } from "./operationsList.js";

const filterLabels: Record<OperationsFilter, string> = {
  all: "Tümü",
  overdue: "Gecikmiş",
  arrivals: "Gelişler",
  departures: "Çıkışlar",
};

export function OperationsPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id) ?? "";
  const [filter, setFilter] = useState<OperationsFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const operationsQuery = useQuery({
    queryKey: ["booking-operations", propertyId],
    queryFn: () => apiRequest<BookingOperation[]>(`/bookings/operations?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const bookingQuery = useQuery({
    queryKey: ["booking", selectedBookingId],
    queryFn: () => apiRequest<Booking>(`/bookings/${selectedBookingId}`),
    enabled: Boolean(selectedBookingId),
    staleTime: 0,
  });
  const result = getOperationsList(operationsQuery.data ?? [], filter, deferredSearch);

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><CalendarCheck2 size={21} /></span>
        <div><p className="mb-1 text-sm font-medium text-teal-700">Ön büro</p><h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Operasyon</h1><p className="mb-0 mt-2 text-sm text-slate-500">Bugün tamamlanması gereken ve gecikmiş giriş-çıkış işlemlerini takip edin.</p></div>
      </div>

      <div className="mb-4">
        <FilterToolbar
          options={(Object.keys(filterLabels) as OperationsFilter[]).map((item) => ({ value: item, label: filterLabels[item], count: result.counts[item] }))}
          value={filter}
          onValueChange={setFilter}
          searchValue={search}
          onSearchChange={setSearch}
          searchLabel="Operasyon ara"
          searchPlaceholder="Misafir, oda veya rezervasyon kodu"
        />
      </div>

      {operationsQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Operasyonlar yükleniyor…</div>}
      {operationsQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{operationsQuery.error.message}</div>}
      {bookingQuery.error && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => bookingQuery.refetch()}>Tekrar dene</Button></div>}

      {!operationsQuery.isLoading && !operationsQuery.error && result.items.length > 0 && <div className="grid gap-3 lg:grid-cols-2">
        {result.items.map((operation) => {
          const info = bookingOperationKindInfo[operation.kind];
          const Icon = info.icon;
          const isOpening = selectedBookingId === operation.bookingId && bookingQuery.isLoading;
          return <button key={operation.bookingId} type="button" onClick={() => setSelectedBookingId(operation.bookingId)} disabled={isOpening} className="focus-ring group rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow-md disabled:cursor-wait">
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0"><strong className="block truncate text-sm font-semibold text-slate-900">{operation.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 block truncate text-xs text-slate-500">Oda {operation.roomNames.join(", ")} · {operation.confirmationCode}</span></span>
              <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold", info.style)}><Icon size={12} />{info.label}</span>
            </span>
            <span className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs"><span className="text-slate-500">Planlanan tarih: {formatBookingOperationDate(operation.scheduledDate)}</span><span className="inline-flex items-center gap-1 font-medium text-teal-700">{isOpening ? "Açılıyor…" : "Rezervasyonu aç"}<ChevronRight size={14} /></span></span>
          </button>;
        })}
      </div>}

      {!operationsQuery.isLoading && !operationsQuery.error && result.items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><CalendarCheck2 className="mx-auto text-slate-300" size={28} /><p className="mb-0 mt-3 text-sm font-medium text-slate-700">Bekleyen operasyon bulunamadı</p><p className="mb-0 mt-1 text-xs text-slate-500">Arama veya filtre seçiminizi değiştirin.</p></div>}

      <ReservationDrawer
        booking={bookingQuery.data ?? null}
        selection={null}
        rooms={roomsQuery.data ?? []}
        open={Boolean(selectedBookingId && bookingQuery.data)}
        onOpenChange={(nextOpen) => { if (!nextOpen) setSelectedBookingId(null); }}
      />
    </PageContainer>
  );
}
