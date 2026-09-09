import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, CheckCircle2, ChevronDown, ChevronRight, CircleDollarSign, IdCard, LogIn, LogOut, MessageSquareText, Printer, RefreshCw, Sparkles, TriangleAlert, UserX } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";

import type { BookingOperation, DailyOperationsSummary, SameDayTurnoverSummary } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { CheckoutConfirmationDialog } from "../Calendar/CheckoutConfirmationDialog.js";
import { NoShowDialog } from "../Calendar/NoShowDialog.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingOperationKindInfo, formatBookingOperationDate } from "../Calendar/bookingOperationPresentation.js";
import type { OperationQuickActionInput, OperationsFilter } from "./Operations.types.js";
import { getOperationFolioSummary, requiresCheckoutBalanceConfirmation } from "./operationFolio.js";
import { getArrivalReadiness } from "./operationReadiness.js";
import { getOperationsList } from "./operationsList.js";

const filterLabels: Record<OperationsFilter, string> = {
  all: "Tümü",
  overdue: "Gecikmiş",
  arrivals: "Gelişler",
  departures: "Çıkışlar",
};

export function OperationsPage() {
  const propertyId = useAuthStore((state) => state.session?.property.id) ?? "";
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<OperationsFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [noShowOperation, setNoShowOperation] = useState<BookingOperation | null>(null);
  const [checkoutOperation, setCheckoutOperation] = useState<BookingOperation | null>(null);
  const deferredSearch = useDeferredValue(search);
  const operationsQuery = useQuery({
    queryKey: ["booking-operations", propertyId],
    queryFn: () => apiRequest<DailyOperationsSummary>(`/bookings/operations?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const roomsQuery = useQuery({
    queryKey: ["rooms", propertyId],
    queryFn: () => apiRequest<Room[]>(`/rooms?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
  });
  const turnoverQuery = useQuery({
    queryKey: ["room-turnovers", propertyId],
    queryFn: () => apiRequest<SameDayTurnoverSummary>(`/rooms/same-day-turnovers?propertyId=${propertyId}`),
    enabled: Boolean(propertyId),
    refetchInterval: 30_000,
  });
  const bookingQuery = useQuery({
    queryKey: ["booking", selectedBookingId],
    queryFn: () => apiRequest<Booking>(`/bookings/${selectedBookingId}`),
    enabled: Boolean(selectedBookingId),
    staleTime: 0,
  });
  const actionMutation = useMutation({
    mutationFn: (input: OperationQuickActionInput) => apiRequest(`/bookings/${input.bookingId}/${input.action}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ version: input.version }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["room-turnovers"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setNoShowOperation(null);
      setCheckoutOperation(null);
    },
  });
  const result = getOperationsList(operationsQuery.data?.operations ?? [], filter, deferredSearch);
  const turnovers = turnoverQuery.data?.rooms ?? [];
  const readyTurnoverCount = turnovers.filter((room) => ["clean", "inspected"].includes(room.housekeepingStatus ?? "clean")).length;

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><CalendarCheck2 size={21} /></span>
          <div><p className="mb-1 text-sm font-medium text-teal-700">Ön büro</p><h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Operasyon</h1><p className="mb-0 mt-2 text-sm text-slate-500">Bugün tamamlanması gereken ve gecikmiş giriş-çıkış işlemlerini takip edin.</p></div>
        </div>
        <details className="group relative"><summary className="focus-ring flex h-8 cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden"><Printer size={14} />Günlük listeler<ChevronDown size={13} className="transition group-open:rotate-180" /></summary><div className="absolute right-0 z-20 mt-2 w-52 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-slate-900/5"><Link to="/operations/print/arrivals" target="_blank" rel="noreferrer" className="focus-ring flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><LogIn size={14} />Geliş listesini yazdır</Link><Link to="/operations/print/departures" target="_blank" rel="noreferrer" className="focus-ring flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><LogOut size={14} />Çıkış listesini yazdır</Link></div></details>
      </div>

      {turnovers.length > 0 && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-orange-900"><RefreshCw size={16} /><span><strong>{turnovers.length} oda</strong> bugün çıkış sonrası yeniden giriş alacak</span></div>
        <span className="text-xs font-medium text-orange-800">{readyTurnoverCount}/{turnovers.length} hazır · Oda {turnovers.map((room) => room.roomName).join(", ")}</span>
      </div>}

      <div className="mb-4">
        <FilterToolbar
          options={(Object.keys(filterLabels) as OperationsFilter[]).map((item) => ({ value: item, label: filterLabels[item], count: result.counts[item] }))}
          value={filter}
          onValueChange={setFilter}
          filterLabel="Operasyon filtresi"
          compactFilterLabel="Operasyon"
          countNoun="operasyon"
          searchValue={search}
          onSearchChange={setSearch}
          searchLabel="Operasyon ara"
          searchPlaceholder="Misafir, oda, rezervasyon kodu veya not"
        />
      </div>

      {operationsQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Operasyonlar yükleniyor…</div>}
      {operationsQuery.error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{operationsQuery.error.message}</div>}
      {bookingQuery.error && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => bookingQuery.refetch()}>Tekrar dene</Button></div>}
      {actionMutation.error && !noShowOperation && !checkoutOperation && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>İşlem tamamlanamadı: {actionMutation.error.message}</span><Button size="sm" variant="secondary" onClick={() => actionMutation.reset()}>Kapat</Button></div>}

      {!operationsQuery.isLoading && !operationsQuery.error && result.items.length > 0 && <div className="grid gap-3 lg:grid-cols-2">
        {result.items.map((operation) => {
          const info = bookingOperationKindInfo[operation.kind];
          const Icon = info.icon;
          const readiness = getArrivalReadiness(operation);
          const folioSummary = getOperationFolioSummary(operation);
          const isOpening = selectedBookingId === operation.bookingId && bookingQuery.isLoading;
          const isActionPending = actionMutation.isPending && actionMutation.variables?.bookingId === operation.bookingId;
          const isArrival = operation.kind === "arrival_today" || operation.kind === "arrival_overdue";
          const checkInBlocked = operation.missingIdentityGuestCount > 0;
          const operationTurnovers = turnovers.filter((room) => room.arrivalBookingId === operation.bookingId);
          const areTurnoverRoomsReady = operationTurnovers.every((room) => ["clean", "inspected"].includes(room.housekeepingStatus ?? "clean"));
          return <article key={operation.bookingId} className="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><strong className="block truncate text-sm font-semibold text-slate-900">{operation.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 block truncate text-xs text-slate-500">Oda {operation.roomNames.join(", ")} · {operation.confirmationCode}</span></div>
              <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold", info.style)}><Icon size={12} />{info.label}</span>
            </div>
            {readiness && <div className="mt-3 flex flex-wrap gap-1.5">
              {operationTurnovers.length > 0 && <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium", areTurnoverRoomsReady ? "bg-teal-50 text-teal-700" : "bg-orange-50 text-orange-800")}><RefreshCw size={13} /> Aynı gün dönüş · Oda {operationTurnovers.map((room) => room.roomName).join(", ")}</span>}
              {readiness.isReady && <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-700"><CheckCircle2 size={13} /> Check-in için hazır</span>}
              {readiness.missingIdentityGuestCount > 0 && <span className="inline-flex items-center gap-1 rounded-md bg-orange-100 px-2 py-1 text-[11px] font-medium text-orange-800"><IdCard size={13} /> {readiness.missingIdentityGuestCount} kimlik eksik</span>}
              {readiness.unreadyRoomNames.length > 0 && <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-1 text-[11px] font-medium text-orange-800"><Sparkles size={13} /> Oda {readiness.unreadyRoomNames.join(", ")} hazır değil</span>}
            </div>}
            {operation.notes && <div className={cn("mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5", operation.isImportantNote ? "bg-orange-50 text-orange-950" : "bg-slate-50 text-slate-700")}>
              {operation.isImportantNote ? <TriangleAlert size={15} className="mt-0.5 shrink-0 text-orange-700" /> : <MessageSquareText size={15} className="mt-0.5 shrink-0 text-slate-500" />}
              <div className="min-w-0"><strong className="block text-[11px] font-semibold">{operation.isImportantNote ? "Önemli resepsiyon notu" : "Resepsiyon notu"}</strong><p className="mb-0 mt-0.5 line-clamp-2 text-xs leading-5">{operation.notes}</p></div>
            </div>}
            {folioSummary && <div className="mt-3 flex flex-wrap gap-1.5">
              <span className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium",
                folioSummary.kind === "settled" && "bg-teal-50 text-teal-700",
                folioSummary.kind === "due" && "bg-orange-50 text-orange-800",
                folioSummary.kind === "credit" && "bg-slate-100 text-slate-600",
                folioSummary.kind === "unavailable" && "bg-slate-100 text-slate-600",
              )}><CircleDollarSign size={13} />{folioSummary.label}</span>
            </div>}
            <div className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-slate-500">Planlanan tarih: {formatBookingOperationDate(operation.scheduledDate)}</span>
              <div className="flex flex-wrap items-center gap-2">
                {isArrival ? <>
                  <Button
                    type="button"
                    size="sm"
                    loading={isActionPending && actionMutation.variables?.action === "check-in"}
                    disabled={checkInBlocked || actionMutation.isPending}
                    title={checkInBlocked ? "Check-in için tüm konaklayanların kimlik bilgileri tamamlanmalıdır." : undefined}
                    onClick={() => { actionMutation.reset(); actionMutation.mutate({ bookingId: operation.bookingId, version: operation.version, action: "check-in" }); }}
                  ><LogIn size={14} />Check-in yap</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={actionMutation.isPending} onClick={() => { actionMutation.reset(); setNoShowOperation(operation); }}><UserX size={14} />Gelmedi</Button>
                </> : <Button
                  type="button"
                  size="sm"
                  loading={isActionPending}
                  disabled={actionMutation.isPending}
                  onClick={() => {
                    actionMutation.reset();
                    if (requiresCheckoutBalanceConfirmation(operation)) {
                      setCheckoutOperation(operation);
                      return;
                    }
                    actionMutation.mutate({ bookingId: operation.bookingId, version: operation.version, action: "check-out" });
                  }}
                ><LogOut size={14} />Check-out yap</Button>}
                <Button type="button" size="sm" variant="ghost" loading={isOpening} disabled={actionMutation.isPending} onClick={() => setSelectedBookingId(operation.bookingId)}>Detay<ChevronRight size={14} /></Button>
              </div>
            </div>
          </article>;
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
      <NoShowDialog
        roomNames={noShowOperation?.roomNames ?? []}
        open={Boolean(noShowOperation)}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) { actionMutation.reset(); setNoShowOperation(null); } }}
        onConfirm={() => {
          if (!noShowOperation) return;
          actionMutation.mutate({ bookingId: noShowOperation.bookingId, version: noShowOperation.version, action: "no-show" });
        }}
      />
      <CheckoutConfirmationDialog
        guestName={checkoutOperation?.primaryGuestName ?? "Misafir"}
        isEarlyCheckout={false}
        folioSummary={checkoutOperation ? getOperationFolioSummary(checkoutOperation) : null}
        open={Boolean(checkoutOperation)}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) { actionMutation.reset(); setCheckoutOperation(null); } }}
        onConfirm={() => {
          if (!checkoutOperation) return;
          actionMutation.mutate({ bookingId: checkoutOperation.bookingId, version: checkoutOperation.version, action: "check-out" });
        }}
      />
    </PageContainer>
  );
}
