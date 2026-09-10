import { useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, CheckCircle2, ChevronLeft, ChevronRight, Clock3, CreditCard, Info, Landmark, Printer, ReceiptText, RotateCcw, WalletCards } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getBusinessDate, type DailyCashSummary, type OpenBalancesReport, type PaymentMethod } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { resolveCashierBusinessDate, shiftCashierBusinessDate } from "./cashierDate.js";
import { cashierPaymentMethodLabels, formatCashierBusinessDate, formatCashierBusinessWindow, formatCashierMoney, formatCashierMovementTime, getCashierBusinessDayStatus, resolveCashierBusinessDayCutoff } from "./cashierPresentation.js";

const paymentMethodIcons: Record<PaymentMethod, typeof Banknote> = {
  cash: Banknote,
  credit_card: CreditCard,
  bank_transfer: Landmark,
  other: WalletCards,
};

export function CashierPage() {
  const property = useAuthStore((state) => state.session?.property);
  const role = useAuthStore((state) => state.session?.role);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDate = searchParams.get("date");
  const currentBusinessDate = property ? getBusinessDate(new Date(), property.timezone, property.businessDayCutoff) : "";
  const businessDate = property ? resolveCashierBusinessDate(requestedDate, currentBusinessDate) : "";
  const summaryQuery = useQuery({
    queryKey: ["daily-cash-summary", property?.id, businessDate],
    queryFn: () => apiRequest<DailyCashSummary>(`/cashier/daily-summary?propertyId=${property?.id}&date=${businessDate}`),
    enabled: Boolean(property),
  });
  const openBalancesQuery = useQuery({
    queryKey: ["open-balances", property?.id],
    queryFn: () => apiRequest<OpenBalancesReport>(`/reports/open-balances?propertyId=${property?.id}`),
    enabled: Boolean(property && (role === "owner" || role === "manager")),
  });

  useEffect(() => {
    if (!property || requestedDate === businessDate) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("date", businessDate);
    setSearchParams(nextParams, { replace: true });
  }, [businessDate, property, requestedDate, searchParams, setSearchParams]);

  if (!property) return null;
  const summary = summaryQuery.data;
  const businessDayStatus = getCashierBusinessDayStatus(businessDate, currentBusinessDate);
  const displayedBusinessDayCutoff = resolveCashierBusinessDayCutoff(summary?.businessDayCutoff, property.businessDayCutoff);
  const setBusinessDate = (date: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("date", resolveCashierBusinessDate(date, currentBusinessDate));
    setSearchParams(nextParams);
  };

  return (
    <PageContainer className="pb-24 lg:pb-0">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><WalletCards size={21} /></span>
        <div>
          <p className="mb-1 text-sm font-medium text-teal-700">Finans</p>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Kasa</h1>
          <p className="mb-0 mt-2 text-sm text-slate-500">Seçilen işletme günündeki tahsilat ve ödeme iadelerini takip edin.</p>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="m-0 text-sm font-medium text-slate-800">{formatCashierBusinessDate(businessDate)} işletme günü</p>
            {businessDayStatus === "active"
              ? <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700"><Clock3 size={12} />Devam ediyor</span>
              : <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"><CheckCircle2 size={12} />Tamamlandı</span>}
          </div>
          <p className="mb-0 mt-1 text-xs text-slate-500">İşletme günü aralığı: {formatCashierBusinessWindow(businessDate, displayedBusinessDayCutoff)} · {property.timezone}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1">
            <button type="button" onClick={() => setBusinessDate(shiftCashierBusinessDate(businessDate, -1))} className="focus-ring grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-50" aria-label="Önceki işletme günü"><ChevronLeft size={16} /></button>
            <DatePicker value={businessDate} onValueChange={setBusinessDate} maxDate={currentBusinessDate} showTodayShortcut={false} ariaLabel="İşletme günü seç" className="h-8 w-40 border-0 px-2 shadow-none hover:border-transparent" />
            <button type="button" disabled={businessDate >= currentBusinessDate} onClick={() => setBusinessDate(shiftCashierBusinessDate(businessDate, 1))} className="focus-ring grid size-8 place-items-center rounded-md text-slate-500 hover:bg-slate-50 disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent" aria-label="Sonraki işletme günü"><ChevronRight size={16} /></button>
          </div>
          <Button size="sm" variant="ghost" disabled={businessDate === currentBusinessDate} onClick={() => setBusinessDate(currentBusinessDate)}>Bugün</Button>
          <Button size="sm" variant="secondary" loading={summaryQuery.isFetching} onClick={() => summaryQuery.refetch()}><RotateCcw size={14} />Yenile</Button>
        </div>
      </div>

      {summaryQuery.isLoading && <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Kasa özeti yükleniyor…</div>}
      {summaryQuery.error && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>Kasa özeti yüklenemedi: {summaryQuery.error.message}</span><Button size="sm" variant="secondary" onClick={() => summaryQuery.refetch()}>Tekrar dene</Button></div>}

      {summary && <>
        <section className="grid gap-3 md:grid-cols-3" aria-label="Günlük kasa toplamları">
          <article className="rounded-xl bg-teal-50 p-5">
            <p className="m-0 text-xs font-medium text-teal-700">Net tahsilat</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-teal-950">{formatCashierMoney(summary.netCollectedMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-teal-700">Tahsilatlar eksi ödeme iadeleri</p>
          </article>
          <article className="rounded-xl bg-teal-50 p-5">
            <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-teal-700"><ArrowDownToLine size={14} />Toplam tahsilat</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-teal-950">{formatCashierMoney(summary.totalPaymentsMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-teal-700">Folyolara kaydedilen ödemeler</p>
          </article>
          <article className="rounded-xl bg-orange-50 p-5">
            <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-orange-700"><ArrowUpFromLine size={14} />Toplam ödeme iadesi</p>
            <p className="mb-0 mt-2 text-2xl font-semibold tabular-nums text-orange-950">{formatCashierMoney(summary.totalRefundsMinor, summary.currency)}</p>
            <p className="mb-0 mt-2 text-xs text-orange-700">Misafire geri ödenen tutar</p>
          </article>
        </section>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600"><Info className="mt-0.5 shrink-0 text-slate-400" size={14} /><p className="m-0">Ekstra ücret iptali yalnızca yanlış borcu folyodan düşürür; misafire para ödenmediği için ödeme iadesi toplamına eklenmez.</p></div>

        {(role === "owner" || role === "manager") && openBalancesQuery.data && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2 text-sm text-amber-950">
              <ReceiptText className="shrink-0 text-amber-700" size={16} />
              <span><strong>{openBalancesQuery.data.receivableCount}</strong> folyoda toplam <strong>{formatCashierMoney(openBalancesQuery.data.totalReceivableMinor, openBalancesQuery.data.currency)}</strong> açık alacak bulunuyor.</span>
            </div>
            <Link to="/reports#open-balances" className="focus-ring shrink-0 text-xs font-semibold text-amber-800 underline decoration-amber-300 underline-offset-2 hover:text-amber-950">Görüntüle</Link>
          </div>
        )}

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

        <section className="mt-4 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-slate-900">Günlük kasa hareketleri</h2>
              <p className="mb-0 mt-1 text-xs text-slate-500">Yukarıdaki toplamları oluşturan tahsilat ve ödeme iadeleri.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{summary.movements.length} işlem</span><Link to={`/cashier/print?date=${businessDate}`} target="_blank" rel="noreferrer" className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"><Printer size={15} />Yazdır</Link></div>
          </div>
          {summary.movements.length > 0 ? <div className="divide-y divide-slate-100">
            {summary.movements.map((movement) => {
              const isPayment = movement.type === "payment";
              const MovementIcon = isPayment ? ArrowDownToLine : ArrowUpFromLine;
              return <article key={movement.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_minmax(180px,auto)_auto]">
                <span className={`row-span-2 grid size-9 place-items-center rounded-full sm:row-span-1 ${isPayment ? "bg-teal-50 text-teal-700" : "bg-orange-50 text-orange-700"}`}><MovementIcon size={16} /></span>
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-medium text-slate-900">{movement.primaryGuestName ?? "Misafir bilgisi yok"}</p>
                  <p className="mb-0 mt-1 truncate text-xs text-slate-500">{movement.confirmationCode} · {movement.description}</p>
                </div>
                <div className="col-span-2 col-start-2 min-w-0 text-xs text-slate-500 sm:col-auto sm:text-right">
                  <p className="m-0 truncate"><span className="font-medium text-slate-700">{isPayment ? "Tahsilat" : "Ödeme iadesi"}</span> · {cashierPaymentMethodLabels[movement.paymentMethod]}</p>
                  <p className="mb-0 mt-1 truncate">{formatCashierMovementTime(movement.createdAt, summary.timezone)} · {movement.createdByName}</p>
                </div>
                <p className={`m-0 text-right text-sm font-semibold tabular-nums ${isPayment ? "text-teal-700" : "text-orange-700"}`}>{isPayment ? "+" : "−"}{formatCashierMoney(movement.amountMinor, summary.currency)}</p>
              </article>;
            })}
          </div> : <div className="px-5 py-10 text-center"><WalletCards className="mx-auto text-slate-300" size={26} /><p className="mb-0 mt-3 text-sm font-medium text-slate-700">Bu işletme gününde kasa hareketi yok</p><p className="mb-0 mt-1 text-xs text-slate-500">Tahsilat veya ödeme iadesi kaydedildiğinde burada gösterilir.</p></div>}
        </section>
      </>}
    </PageContainer>
  );
}
