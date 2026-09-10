import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import type { FolioStatement } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { formatStatementDate, formatStatementDateTime, formatStatementMoney, getStatementBalanceLabel, getStatementEntryLabel, getStatementEntrySign, folioStatementStatusLabels } from "./folioStatementPresentation.js";

export function FolioStatementPage() {
  const { folioId = "" } = useParams();
  const statementQuery = useQuery({
    queryKey: ["folio-statement", folioId],
    queryFn: () => apiRequest<FolioStatement>(`/folios/${folioId}/statement`),
    enabled: Boolean(folioId),
    staleTime: 0,
  });
  const statement = statementQuery.data;

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
      <div className="print-hidden mx-auto mb-4 flex max-w-[900px] items-center justify-between gap-3">
        <Link to="/calendar" className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white"><ArrowLeft size={16} />Rezervasyonlara dön</Link>
        <Button variant="secondary" disabled={!statement} onClick={() => window.print()}><Printer size={15} />Yazdır</Button>
      </div>

      {statementQuery.isLoading && <LoadingState className="mx-auto min-h-64 max-w-[900px]" label="Hesap dökümü hazırlanıyor…" />}
      {statementQuery.error && <ErrorState className="mx-auto max-w-[900px]" message={<>Hesap dökümü hazırlanamadı: {statementQuery.error.message}</>} onAction={() => statementQuery.refetch()} />}

      {statement && <main className="print-document mx-auto max-w-[900px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-6">
          <div>
            <p className="m-0 text-xl font-semibold text-slate-950">{statement.propertyName}</p>
            <h1 className="mb-0 mt-3 text-3xl font-semibold tracking-tight text-slate-950">Hesap dökümü</h1>
            <p className="mb-0 mt-2 text-sm text-slate-500">Rezervasyon {statement.confirmationCode}</p>
          </div>
          <div className="text-right">
            <span className="inline-flex rounded-full border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600">Mali belge değildir</span>
            <p className="mb-0 mt-3 text-xs text-slate-500">Oluşturulma<br /><strong className="font-medium text-slate-700">{formatStatementDateTime(statement.generatedAt, statement.timezone)}</strong></p>
          </div>
        </header>

        <section className="grid gap-5 border-b border-slate-200 py-6 sm:grid-cols-3">
          <div><p className="m-0 text-xs text-slate-400">Ana misafir</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{statement.primaryGuestName ?? "Misafir bilgisi yok"}</p></div>
          <div><p className="m-0 text-xs text-slate-400">Rezervasyon durumu</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{folioStatementStatusLabels[statement.bookingStatus]}</p></div>
          <div><p className="m-0 text-xs text-slate-400">Folyo durumu</p><p className="mb-0 mt-1 text-sm font-medium text-slate-900">{statement.isClosed ? "Kapalı" : "Açık"}</p></div>
          <div className="sm:col-span-3"><p className="m-0 text-xs text-slate-400">Konaklama</p><div className="mt-1 space-y-1">{statement.rooms.map((room) => <p key={room.id} className="m-0 text-sm text-slate-700"><strong className="font-medium text-slate-900">Oda {room.name}</strong> · {formatStatementDate(room.checkIn)} – {formatStatementDate(room.checkOut)}</p>)}</div></div>
        </section>

        <section className="py-6">
          <div className="mb-3 flex items-center gap-2"><ReceiptText size={17} className="text-slate-500" /><h2 className="m-0 text-base font-semibold text-slate-900">Folyo hareketleri</h2></div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 print:overflow-visible">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm print:min-w-0">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-3 py-2.5 font-medium">Tarih</th><th className="px-3 py-2.5 font-medium">İşlem</th><th className="px-3 py-2.5 font-medium">İşlemi yapan</th><th className="px-3 py-2.5 text-right font-medium">Tutar</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {statement.entries.map((entry) => <tr key={entry.id} className="break-inside-avoid">
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{formatStatementDateTime(entry.createdAt, statement.timezone)}</td>
                  <td className="px-3 py-3"><span className="block font-medium text-slate-800">{entry.description}{entry.isReversed && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">İptal edildi</span>}</span><span className="mt-0.5 block text-xs text-slate-500">{getStatementEntryLabel(entry)}</span></td>
                  <td className="px-3 py-3 text-xs text-slate-600">{entry.createdByName}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums text-slate-900">{getStatementEntrySign(entry)}{formatStatementMoney(entry.amountMinor, statement.currency)}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ml-auto w-full max-w-sm border-t border-slate-300 pt-4 text-sm">
          <div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>Toplam ücret</span><span className="tabular-nums">{formatStatementMoney(statement.totalChargesMinor, statement.currency)}</span></div>
          <div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>İndirim ve ücret iptali</span><span className="tabular-nums">−{formatStatementMoney(statement.totalAdjustmentsMinor, statement.currency)}</span></div>
          <div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>Tahsilat</span><span className="tabular-nums">−{formatStatementMoney(statement.totalPaymentsMinor, statement.currency)}</span></div>
          <div className="flex justify-between gap-4 py-1.5 text-slate-600"><span>Ödeme iadesi</span><span className="tabular-nums">+{formatStatementMoney(statement.totalRefundsMinor, statement.currency)}</span></div>
          <div className="mt-2 flex justify-between gap-4 border-t-2 border-slate-900 pt-3 text-base font-semibold text-slate-950"><span>{getStatementBalanceLabel(statement.balanceMinor)}</span><span className="tabular-nums">{formatStatementMoney(statement.balanceMinor, statement.currency)}</span></div>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-400">Bu hesap dökümü rezervasyona ait operasyonel folyo hareketlerini gösterir; fatura, e-arşiv veya mali makbuz yerine geçmez.</footer>
      </main>}
    </div>
  );
}
