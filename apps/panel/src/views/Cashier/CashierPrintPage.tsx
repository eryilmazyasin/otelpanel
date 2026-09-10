import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { getBusinessDate, type DailyCashSummary } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { resolveCashierBusinessDate } from "./cashierDate.js";
import { cashierPaymentMethodLabels, formatCashierBusinessDate, formatCashierBusinessWindow, formatCashierMoney, formatCashierMovementTime, resolveCashierBusinessDayCutoff } from "./cashierPresentation.js";

export function CashierPrintPage() {
  const property = useAuthStore((state) => state.session?.property);
  const [searchParams] = useSearchParams();
  const currentBusinessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const businessDate = property ? resolveCashierBusinessDate(searchParams.get("date"), currentBusinessDate) : "";
  const summaryQuery = useQuery({
    queryKey: ["daily-cash-summary", "print", property?.id, businessDate],
    queryFn: () => apiRequest<DailyCashSummary>(`/cashier/daily-summary?propertyId=${property?.id}&date=${businessDate}`),
    enabled: Boolean(property && businessDate),
    staleTime: 0,
  });
  const summary = summaryQuery.data;
  const displayedCutoff = property && summary ? resolveCashierBusinessDayCutoff(summary.businessDayCutoff, property.businessDayCutoff) : "";

  if (!property) return null;

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
      <div className="print-hidden mx-auto mb-4 flex max-w-[1120px] items-center justify-between gap-3">
        <Link to={`/cashier?date=${businessDate}`} className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white"><ArrowLeft size={16} />Kasaya dön</Link>
        <Button variant="secondary" disabled={!summary} onClick={() => window.print()}><Printer size={15} />Yazdır</Button>
      </div>

      {summaryQuery.isLoading && <LoadingState className="mx-auto min-h-64 max-w-[1120px]" label="Kasa hareketleri hazırlanıyor…" />}
      {summaryQuery.error && <ErrorState className="mx-auto max-w-[1120px]" message={<>Kasa hareketleri hazırlanamadı: {summaryQuery.error.message}</>} onAction={() => summaryQuery.refetch()} />}

      {summary && <main className="print-document mx-auto max-w-[1120px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-end justify-between gap-6 border-b-2 border-slate-900 pb-5">
          <div><p className="m-0 text-lg font-semibold text-slate-950">{property.name}</p><h1 className="mb-0 mt-2 text-2xl font-semibold tracking-tight text-slate-950">Günlük kasa hareketleri</h1><p className="mb-0 mt-1 text-sm text-slate-500">{formatCashierBusinessDate(summary.businessDate)} · {formatCashierBusinessWindow(summary.businessDate, displayedCutoff)}</p></div>
          <div className="text-right"><strong className="block text-2xl tabular-nums text-slate-950">{summary.movements.length}</strong><span className="text-xs text-slate-500">işlem</span></div>
        </header>

        <section className="mt-5 grid grid-cols-3 gap-3" aria-label="Günlük kasa toplamları">
          <div className="rounded-lg bg-slate-50 p-3"><span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Net tahsilat</span><strong className="mt-1 block text-base tabular-nums text-slate-900">{formatCashierMoney(summary.netCollectedMinor, summary.currency)}</strong></div>
          <div className="rounded-lg bg-slate-50 p-3"><span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Toplam tahsilat</span><strong className="mt-1 block text-base tabular-nums text-slate-900">{formatCashierMoney(summary.totalPaymentsMinor, summary.currency)}</strong></div>
          <div className="rounded-lg bg-slate-50 p-3"><span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Toplam iade</span><strong className="mt-1 block text-base tabular-nums text-slate-900">{formatCashierMoney(summary.totalRefundsMinor, summary.currency)}</strong></div>
        </section>

        <section className="mt-4 grid grid-cols-4 gap-2" aria-label="Ödeme yöntemi toplamları">
          {summary.methods.map((method) => <div key={method.method} className="rounded-lg border border-slate-200 p-2.5"><strong className="block text-xs text-slate-800">{cashierPaymentMethodLabels[method.method]}</strong><span className="mt-1 block text-[10px] text-slate-500">Net {formatCashierMoney(method.netMinor, summary.currency)}</span></div>)}
        </section>

        {summary.movements.length > 0 ? <table className="mt-5 w-full table-fixed border-collapse text-left text-[10px]">
          <thead className="border-y border-slate-300 bg-slate-50 text-slate-600"><tr><th className="w-[9%] px-2 py-2">Saat</th><th className="w-[20%] px-2 py-2">Misafir / Rezervasyon</th><th className="w-[13%] px-2 py-2">Hareket</th><th className="w-[14%] px-2 py-2">Yöntem</th><th className="w-[19%] px-2 py-2">Açıklama</th><th className="w-[14%] px-2 py-2">İşlemi yapan</th><th className="w-[11%] px-2 py-2 text-right">Tutar</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{summary.movements.map((movement) => {
            const isPayment = movement.type === "payment";
            return <tr key={movement.id} className="break-inside-avoid align-top"><td className="px-2 py-2.5 text-slate-600">{formatCashierMovementTime(movement.createdAt, summary.timezone)}</td><td className="px-2 py-2.5"><strong className="block text-slate-900">{movement.primaryGuestName ?? "Misafir bilgisi yok"}</strong><span className="mt-1 block text-slate-500">{movement.confirmationCode}</span></td><td className="px-2 py-2.5 text-slate-700">{isPayment ? "Tahsilat" : "Ödeme iadesi"}</td><td className="px-2 py-2.5 text-slate-700">{cashierPaymentMethodLabels[movement.paymentMethod]}</td><td className="px-2 py-2.5 text-slate-600">{movement.description}</td><td className="px-2 py-2.5 text-slate-600">{movement.createdByName}</td><td className="px-2 py-2.5 text-right font-semibold tabular-nums text-slate-900">{isPayment ? "+" : "−"}{formatCashierMoney(movement.amountMinor, summary.currency)}</td></tr>;
          })}</tbody>
        </table> : <div className="mt-6 rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">Bu işletme gününde yazdırılacak kasa hareketi bulunmuyor.</div>}

        <footer className="mt-8 flex justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-400"><span>OtelPanel günlük kasa çıktısı</span><span>{property.timezone}</span></footer>
      </main>}
    </div>
  );
}
