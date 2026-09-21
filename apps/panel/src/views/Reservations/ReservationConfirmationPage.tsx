import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import type { FolioStatement } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { Booking } from "../../types.js";
import { formatConfirmationDate, formatConfirmationDateTime, formatConfirmationMoney, getReservationConfirmationViewModel } from "./reservationConfirmation.js";

export function ReservationConfirmationPage() {
  const { bookingId = "" } = useParams();
  const property = useAuthStore((state) => state.session?.property);
  const bookingQuery = useQuery({ queryKey: ["booking", bookingId], queryFn: () => apiRequest<Booking>(`/bookings/${bookingId}`), enabled: Boolean(bookingId), staleTime: 0 });
  const folioId = bookingQuery.data?.folioId;
  const statementQuery = useQuery({ queryKey: ["folio-statement", folioId], queryFn: () => apiRequest<FolioStatement>(`/folios/${folioId}/statement`), enabled: Boolean(folioId), staleTime: 0 });
  const statementReady = !folioId || statementQuery.isSuccess;
  const view = bookingQuery.data && property && statementReady
    ? getReservationConfirmationViewModel({ propertyName: property.name, timezone: property.timezone, generatedAt: new Date().toISOString(), booking: bookingQuery.data, ...(statementQuery.data ? { statement: statementQuery.data } : {}) })
    : null;

  return <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
    <div className="print-hidden mx-auto mb-4 flex max-w-[900px] items-center justify-between gap-3">
      <Link to="/calendar" className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white"><ArrowLeft size={16} />Rezervasyonlara dön</Link>
      <Button variant="secondary" disabled={!view} onClick={() => window.print()}><Printer size={15} />Yazdır</Button>
    </div>
    {(bookingQuery.isLoading || (Boolean(folioId) && statementQuery.isLoading)) && <LoadingState className="mx-auto min-h-64 max-w-[900px]" label="Rezervasyon belgesi hazırlanıyor…" />}
    {bookingQuery.error && <ErrorState className="mx-auto max-w-[900px]" message={<>Belge hazırlanamadı: {bookingQuery.error.message}</>} onAction={() => bookingQuery.refetch()} />}
    {statementQuery.error && <ErrorState className="mx-auto max-w-[900px]" message={<>Finans özeti alınamadı: {statementQuery.error.message}</>} onAction={() => statementQuery.refetch()} />}
    {view && <main className="print-document mx-auto max-w-[900px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-6">
        <div><p className="m-0 text-xl font-semibold text-slate-950">{view.propertyName}</p><h1 className="mb-0 mt-3 text-3xl font-semibold tracking-tight text-slate-950">{view.title}</h1><p className="mb-0 mt-2 text-sm text-slate-500">Rezervasyon kodu <strong className="font-medium text-slate-800">{view.confirmationCode}</strong></p></div>
        <div className="text-right"><p className="mb-0 text-xs text-slate-500">Belge oluşturulma<br /><strong className="font-medium text-slate-700">{formatConfirmationDateTime(view.generatedAt, view.timezone)}</strong></p></div>
      </header>
      <section className="grid gap-5 border-b border-slate-200 py-6 sm:grid-cols-3"><div><p className="m-0 text-xs text-slate-400">Durum</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{view.statusLabel}</p></div><div><p className="m-0 text-xs text-slate-400">Ana misafir</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{view.primaryGuestName ?? "Misafir bilgisi yok"}</p></div><div><p className="m-0 text-xs text-slate-400">Konaklayanlar</p><div className="mt-1 space-y-1">{view.guests.map((guest, index) => <p key={`${guest.name}-${index}`} className="m-0 text-sm text-slate-700">{guest.name} <span className="text-xs text-slate-400">· {guest.occupancyLabel}</span></p>)}</div></div></section>
      <section className="py-6"><h2 className="m-0 text-base font-semibold text-slate-900">Konaklama</h2><div className="mt-3 space-y-2">{view.rooms.map((room, index) => <div key={`${room.roomName}-${index}`} className="grid gap-2 rounded-lg border border-slate-200 px-3 py-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]"><div><p className="m-0 text-xs text-slate-400">Oda tipi</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{room.roomTypeName}</p><p className="mb-0 mt-0.5 text-xs text-slate-500">Oda {room.roomName}</p></div><div><p className="m-0 text-xs text-slate-400">Giriş</p><p className="mb-0 mt-1 text-sm text-slate-700">{formatConfirmationDate(room.checkIn, view.timezone)}</p></div><div><p className="m-0 text-xs text-slate-400">Çıkış</p><p className="mb-0 mt-1 text-sm text-slate-700">{formatConfirmationDate(room.checkOut, view.timezone)}</p></div><p className="m-0 self-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">{room.nights} gece</p></div>)}</div></section>
      {view.finance && <section className="ml-auto w-full max-w-sm border-t border-slate-300 pt-4 text-sm"><div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>Toplam</span><span className="tabular-nums">{formatConfirmationMoney(view.finance.total, view.currency)}</span></div><div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>Net tahsilat</span><span className="tabular-nums">{formatConfirmationMoney(view.finance.netCollected, view.currency)}</span></div><div className="mt-2 flex justify-between gap-4 border-t-2 border-slate-900 pt-3 text-base font-semibold text-slate-950"><span>{view.finance.balanceLabel}</span><span className="tabular-nums">{formatConfirmationMoney(view.finance.balance, view.currency)}</span></div></section>}
      <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-400">Mali belge değildir.</footer>
    </main>}
  </div>;
}
