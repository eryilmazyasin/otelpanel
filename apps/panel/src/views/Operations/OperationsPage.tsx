import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2, CheckCircle2, ChevronRight, CircleDollarSign, IdCard, LogIn, LogOut, MessageSquareText, RefreshCw, Sparkles, TriangleAlert, UserX } from "lucide-react";
import { useDeferredValue, useState } from "react";

import type { BookingOperation, DailyOperationsSummary, SameDayTurnoverSummary } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { FilterToolbar } from "../../components/ui/FilterToolbar.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { PrintMenu } from "../../components/ui/PrintMenu.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking, Room } from "../../types.js";
import { CheckoutConfirmationDialog } from "../Calendar/CheckoutConfirmationDialog.js";
import { NoShowDialog } from "../Calendar/NoShowDialog.js";
import { ReservationDrawer } from "../Calendar/ReservationDrawer.js";
import { bookingOperationKindInfo, formatBookingOperationDate } from "../Calendar/bookingOperationPresentation.js";
import type { OperationQuickActionInput, OperationsFilter } from "./Operations.types.js";
import { getOperationFolioSummary } from "./operationFolio.js";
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
  const [confirmationOperation, setConfirmationOperation] = useState<BookingOperation | null>(null);
  const [confirmationAction, setConfirmationAction] = useState<"check-in" | "check-out">("check-out");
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
      body: JSON.stringify({ version: input.version, ...(input.action === "no-show" ? { folioDisposition: input.folioDisposition } : {}) }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["room-turnovers"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
      ]);
      setNoShowOperation(null);
      setConfirmationOperation(null);
    },
  });
  const result = getOperationsList(operationsQuery.data?.operations ?? [], filter, deferredSearch);
  const turnovers = turnoverQuery.data?.rooms ?? [];
  const readyTurnoverCount = turnovers.filter((room) => ["clean", "inspected"].includes(room.housekeepingStatus ?? "clean")).length;

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <PageHeader className="mb-5" title="Operasyon" description="Bugün tamamlanması gereken ve gecikmiş giriş-çıkış işlemlerini takip edin." icon={<CalendarCheck2 size={21} />} actions={<PrintMenu items={[{ label: "Geliş listesini yazdır", description: "Bugünkü planlanan gelişler", href: "/operations/print/arrivals", icon: <LogIn size={15} /> }, { label: "Çıkış listesini yazdır", description: "Bugünkü planlanan çıkışlar", href: "/operations/print/departures", icon: <LogOut size={15} /> }]} />} />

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

      {operationsQuery.isLoading && <LoadingState label="Operasyonlar yükleniyor…" />}
      {operationsQuery.error && <ErrorState message={operationsQuery.error.message} onAction={() => operationsQuery.refetch()} />}
      {bookingQuery.error && <ErrorState className="mb-4" message={<>Rezervasyon detayı açılamadı: {bookingQuery.error.message}</>} onAction={() => bookingQuery.refetch()} />}
      {actionMutation.error && !noShowOperation && !confirmationOperation && <ErrorState className="mb-4" message={<>İşlem tamamlanamadı: {actionMutation.error.message}</>} actionLabel="Kapat" onAction={() => actionMutation.reset()} />}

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
            <div className="mt-4 flex flex-col gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-xs text-slate-500">Planlanan tarih: {formatBookingOperationDate(operation.scheduledDate)}</span>
              <div className="flex w-full flex-nowrap items-center justify-start gap-2">
                {isArrival ? <>
                  <Button
                    type="button"
                    size="sm"
                    loading={isActionPending && actionMutation.variables?.action === "check-in"}
                    disabled={checkInBlocked || actionMutation.isPending}
                    title={checkInBlocked ? "Check-in için tüm konaklayanların kimlik bilgileri tamamlanmalıdır." : undefined}
                    onClick={() => { actionMutation.reset(); setConfirmationAction("check-in"); setConfirmationOperation(operation); }}
                  ><LogIn size={14} />Check-in yap</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={actionMutation.isPending} onClick={() => { actionMutation.reset(); setNoShowOperation(operation); }}><UserX size={14} />Gelmedi</Button>
                </> : <Button
                  type="button"
                  size="sm"
                  loading={isActionPending}
                  disabled={actionMutation.isPending}
                  onClick={() => {
                    actionMutation.reset();
                    setConfirmationAction("check-out");
                    setConfirmationOperation(operation);
                  }}
                ><LogOut size={14} />Check-out yap</Button>}
                <Button type="button" size="sm" variant="ghost" loading={isOpening} disabled={actionMutation.isPending} onClick={() => setSelectedBookingId(operation.bookingId)}>Detay<ChevronRight size={14} /></Button>
              </div>
            </div>
          </article>;
        })}
      </div>}

      {!operationsQuery.isLoading && !operationsQuery.error && result.items.length === 0 && <EmptyState title="Bekleyen operasyon bulunamadı" description="Arama veya filtre seçiminizi değiştirin." icon={<CalendarCheck2 size={28} />} />}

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
        onConfirm={(input) => {
          if (!noShowOperation) return;
          actionMutation.mutate({ bookingId: noShowOperation.bookingId, version: noShowOperation.version, action: "no-show", ...input });
        }}
      />
      <CheckoutConfirmationDialog
        action={confirmationAction}
        guestName={confirmationOperation?.primaryGuestName ?? "Misafir"}
        confirmationCode={confirmationOperation?.confirmationCode ?? "—"}
        roomNames={confirmationOperation?.roomNames ?? []}
        isEarlyCheckout={false}
        folioSummary={confirmationOperation && confirmationAction === "check-out" ? getOperationFolioSummary(confirmationOperation) : null}
        open={Boolean(confirmationOperation)}
        isPending={actionMutation.isPending}
        errorMessage={actionMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) { actionMutation.reset(); setConfirmationOperation(null); } }}
        onConfirm={() => {
          if (!confirmationOperation || actionMutation.isPending) return;
          actionMutation.mutate({ bookingId: confirmationOperation.bookingId, version: confirmationOperation.version, action: confirmationAction });
        }}
      />
    </PageContainer>
  );
}
