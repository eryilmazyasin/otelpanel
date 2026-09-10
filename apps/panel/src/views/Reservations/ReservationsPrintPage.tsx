import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import type { ReservationListResponse } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { getBookingSourceLabel } from "../../lib/bookingSource.js";
import { useAuthStore } from "../../store/auth.js";
import { getFolioBalanceSummary } from "../Calendar/folioBalance.js";
import { createReservationListSearchParams, resolveReservationListUrlState } from "./reservationListUrlState.js";
import { createReservationPrintApiParams, reservationPrintPeriodLabels, resolveReservationPrintPeriod } from "./reservationPrint.js";

const statusLabels = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;
const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

const getReservationPrintData = async (propertyId: string, state: ReturnType<typeof resolveReservationListUrlState>) => {
  const items: ReservationListResponse["items"] = [];
  let total = 0;

  do {
    const params = createReservationPrintApiParams(propertyId, state, items.length);

    const response = await apiRequest<ReservationListResponse>(`/bookings/search?${params.toString()}`);
    items.push(...response.items);
    total = response.total;
  } while (items.length < total);

  return items;
};

export function ReservationsPrintPage() {
  const session = useAuthStore((state) => state.session);
  const propertyId = session?.property.id ?? "";
  const [searchParams] = useSearchParams();
  const listState = resolveReservationListUrlState(searchParams);
  const period = resolveReservationPrintPeriod(searchParams.get("period"));
  const returnSearch = createReservationListSearchParams({ ...listState, page: 1, bookingId: null }).toString();
  const reservationsQuery = useQuery({
    queryKey: ["bookings", "print", propertyId, searchParams.toString()],
    queryFn: () => getReservationPrintData(propertyId, listState),
    enabled: Boolean(propertyId),
    staleTime: 0,
  });
  const items = reservationsQuery.data ?? [];
  const rangeLabel = listState.arrivalFrom || listState.arrivalTo
    ? `Planlanan giriş: ${listState.arrivalFrom ? formatDate(listState.arrivalFrom) : "…"} – ${listState.arrivalTo ? formatDate(listState.arrivalTo) : "…"}`
    : listState.from || listState.to
      ? `Konaklama: ${listState.from ? formatDate(listState.from) : "…"} – ${listState.to ? formatDate(listState.to) : "…"}`
      : "Tüm tarihler";

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
      <div className="print-hidden mx-auto mb-4 flex max-w-[1120px] items-center justify-between gap-3">
        <Link to={`/reservations${returnSearch ? `?${returnSearch}` : ""}`} className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white"><ArrowLeft size={16} />Rezervasyonlara dön</Link>
        <Button variant="secondary" disabled={!reservationsQuery.data} onClick={() => window.print()}><Printer size={15} />Yazdır</Button>
      </div>

      {reservationsQuery.isLoading && <LoadingState className="mx-auto min-h-64 max-w-[1120px]" label="Rezervasyon listesi hazırlanıyor…" />}
      {reservationsQuery.error && <ErrorState className="mx-auto max-w-[1120px]" message={<>Liste hazırlanamadı: {reservationsQuery.error.message}</>} onAction={() => reservationsQuery.refetch()} />}

      {reservationsQuery.data && <main className="print-document mx-auto max-w-[1120px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-end justify-between gap-6 border-b-2 border-slate-900 pb-5">
          <div><p className="m-0 text-lg font-semibold text-slate-950">{session?.property.name}</p><h1 className="mb-0 mt-2 text-2xl font-semibold tracking-tight text-slate-950">{reservationPrintPeriodLabels[period]}</h1><p className="mb-0 mt-1 text-sm text-slate-500">{rangeLabel}</p></div>
          <div className="text-right"><strong className="block text-2xl tabular-nums text-slate-950">{items.length}</strong><span className="text-xs text-slate-500">rezervasyon</span></div>
        </header>

        {items.length > 0 ? <table className="mt-6 w-full table-fixed border-collapse text-left text-[10px]"><thead className="border-y border-slate-300 bg-slate-50 text-slate-600"><tr><th className="w-[22%] px-2 py-2">Misafir</th><th className="w-[20%] px-2 py-2">Konaklama</th><th className="w-[9%] px-2 py-2">Oda</th><th className="w-[12%] px-2 py-2">Durum</th><th className="w-[17%] px-2 py-2">Ödeme</th><th className="w-[10%] px-2 py-2">Kaynak</th><th className="w-[10%] px-2 py-2">Kod</th></tr></thead><tbody className="divide-y divide-slate-200">{items.map((booking) => <tr key={booking.id}><td className="px-2 py-2.5"><strong className="block text-slate-900">{booking.primaryGuestName ?? "Misafir atanmamış"}</strong>{booking.notes && <span className="mt-1 block text-slate-500">{booking.notes}</span>}</td><td className="px-2 py-2.5 text-slate-700">{formatDate(booking.checkIn)}<span className="block text-slate-400">{formatDate(booking.checkOut)}</span></td><td className="px-2 py-2.5 text-slate-700">{booking.roomNames.join(", ") || "—"}</td><td className="px-2 py-2.5 text-slate-700">{statusLabels[booking.status]}</td><td className="px-2 py-2.5 text-slate-700">{getFolioBalanceSummary(booking.folioBalanceMinor, booking.currency).label}</td><td className="px-2 py-2.5 text-slate-700">{getBookingSourceLabel(booking.source)}</td><td className="px-2 py-2.5 text-slate-700">{booking.confirmationCode}</td></tr>)}</tbody></table> : <div className="mt-8 rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Bu dönem ve filtrelerle eşleşen rezervasyon bulunamadı.</div>}

        <footer className="mt-6 flex justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-400"><span>OtelPanel rezervasyon çıktısı</span><span>{format(new Date(), "d MMM yyyy, HH:mm", { locale: tr })}</span></footer>
      </main>}
    </div>
  );
}
