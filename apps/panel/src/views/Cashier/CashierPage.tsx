import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, CreditCard, Info, Landmark, RotateCcw, WalletCards } from "lucide-react";

import { getBusinessDate, type DailyCashSummary, type PaymentMethod } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { cashierPaymentMethodLabels, formatCashierBusinessDate, formatCashierBusinessWindow, formatCashierMoney } from "./cashierPresentation.js";

const paymentMethodIcons: Record<PaymentMethod, typeof Banknote> = {
  cash: Banknote,
  credit_card: CreditCard,
  bank_transfer: Landmark,
  other: WalletCards,
};

export function CashierPage() {
  const property = useAuthStore((state) => state.session?.property);
  const businessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const summaryQuery = useQuery({
    queryKey: ["daily-cash-summary", property?.id, businessDate],
    queryFn: () => apiRequest<DailyCashSummary>(`/cashier/daily-summary?propertyId=${property?.id}&date=${businessDate}`),
    enabled: Boolean(property),
  });
  if (!property) return null;
  const summary = summaryQuery.data;

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><WalletCards size={21} /></span>
        <div>
          <p className="mb-1 text-sm font-medium text-teal-700">Finans</p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Kasa</h1>
          <p className="mb-0 mt-2 text-sm text-slate-500">Güncel işletme günündeki tahsilat ve ödeme iadelerini takip edin.</p>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="m-0 text-sm font-medium text-slate-800">{formatCashierBusinessDate(businessDate)} işletme günü</p>
          <p className="mb-0 mt-1 text-xs text-slate-500">İşletme günü aralığı: {formatCashierBusinessWindow(businessDate, property.businessDayCutoff)} · {property.timezone}</p>
        </div>
        <Button size="sm" variant="secondary" disabled={summaryQuery.isFetching} onClick={() => summaryQuery.refetch()}><RotateCcw size={14} />{summaryQuery.isFetching ? "Yenileniyor…" : "Yenile"}</Button>
      </div>

      {summaryQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Kasa özeti yükleniyor…</div>}
      {summaryQuery.error && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Kasa özeti yüklenemedi: {summaryQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => summaryQuery.refetch()}>Tekrar dene</Button></div>}

      {summary && <>
        <section className="grid gap-3 md:grid-cols-3" aria-label="Günlük kasa toplamları">
          <article className="rounded-xl border border-teal-200 bg-teal-50 p-5">
            <p className="m-0 text-xs font-medium text-teal-700">Net tahsilat</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-teal-950">{formatCashierMoney(summary.netCollectedMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-teal-700">Tahsilatlar eksi ödeme iadeleri</p>
          </article>
          <article className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-emerald-700"><ArrowDownToLine size={14} />Toplam tahsilat</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-emerald-950">{formatCashierMoney(summary.totalPaymentsMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-emerald-700">Folyolara kaydedilen ödemeler</p>
          </article>
          <article className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-rose-700"><ArrowUpFromLine size={14} />Toplam ödeme iadesi</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-rose-950">{formatCashierMoney(summary.totalRefundsMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-rose-700">Misafire geri ödenen tutar</p>
          </article>
        </section>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><Info className="mt-0.5 shrink-0 text-slate-400" size={14} /><p className="m-0">Ekstra ücret iptali yalnızca yanlış borcu folyodan düşürür; misafire para ödenmediği için ödeme iadesi toplamına eklenmez.</p></div>

        <section className="mt-4 rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="m-0 text-base font-semibold text-slate-900">Ödeme yöntemleri</h2>
            <p className="mb-0 mt-1 text-xs text-slate-500">Tahsilat ve iadelerin yöntem bazındaki net dağılımı.</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-b-xl bg-slate-200 sm:grid-cols-2 xl:grid-cols-4">
            {summary.methods.map((method) => {
              const Icon = paymentMethodIcons[method.method];
              return <article key={method.method} className="bg-white p-5">
                <div className="flex items-center gap-2 text-slate-600"><span className="grid size-8 place-items-center rounded-lg bg-slate-100"><Icon size={15} /></span><h3 className="m-0 text-sm font-medium text-slate-800">{cashierPaymentMethodLabels[method.method]}</h3></div>
                <p className="mb-0 mt-4 text-xl font-semibold tabular-nums text-slate-900">{formatCashierMoney(method.netMinor, summary.currency)}</p>
                <p className="mb-0 mt-2 text-xs leading-5 text-slate-500">Tahsilat {formatCashierMoney(method.paymentsMinor, summary.currency)}<br />İade {formatCashierMoney(method.refundsMinor, summary.currency)}</p>
              </article>;
            })}
          </div>
        </section>
      </>}
    </PageContainer>
  );
}
