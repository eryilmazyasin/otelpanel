import { ArrowRight, CalendarCheck2 } from "lucide-react";
import { Link } from "react-router-dom";

import type { BookingOperation } from "@otelpanel/contracts";

import { cn } from "../../lib/cn.js";
import type { DailyOperationsProps } from "./DailyOperations.types.js";
import { bookingOperationKindInfo, formatBookingOperationDate } from "./bookingOperationPresentation.js";
import { getDailyOperationsOverview } from "./dailyOperationsOverview.js";

export function DailyOperations({ operations, isLoading, hasError }: DailyOperationsProps) {
  const overview = getDailyOperationsOverview(operations);

  return (
    <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/50" aria-labelledby="daily-operations-title">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-teal-50 text-teal-700"><CalendarCheck2 size={18} /></span>
          <div>
            <h2 id="daily-operations-title" className="m-0 text-sm font-semibold text-slate-900">Günlük operasyon</h2>
            <p className="mb-0 mt-0.5 text-xs text-slate-500">Bekleyen giriş ve çıkış işlemleri</p>
          </div>
        </div>
        {!isLoading && !hasError && <div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{operations.length}</span>{operations.length > 0 && <Link to="/operations" className="focus-ring inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50">Tümünü gör <ArrowRight size={13} /></Link>}</div>}
      </div>

      {isLoading && <p className="mb-0 mt-4 text-sm text-slate-500">Operasyonlar yükleniyor…</p>}
      {hasError && <p className="mb-0 mt-4 text-sm text-red-600">Günlük operasyon bilgileri yüklenemedi.</p>}
      {!isLoading && !hasError && operations.length === 0 && <p className="mb-0 mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">Bekleyen giriş veya çıkış işlemi yok.</p>}
      {!isLoading && !hasError && operations.length > 0 && <>
        <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {(Object.keys(bookingOperationKindInfo) as BookingOperation["kind"][]).map((kind) => {
            const info = bookingOperationKindInfo[kind];
            const Icon = info.icon;
            return <div key={kind} className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", info.style)}><span className="inline-flex items-center gap-1.5 text-xs font-medium"><Icon size={13} />{info.label}</span><strong className="text-sm">{overview.counts[kind]}</strong></div>;
          })}
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {overview.priorityOperations.map((operation) => {
          const info = bookingOperationKindInfo[operation.kind];
          const Icon = info.icon;
          return (
            <article key={operation.bookingId} className="rounded-xl border border-slate-200 px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold text-slate-900">{operation.primaryGuestName ?? "Misafir atanmamış"}</p>
                  <p className="mb-0 mt-1 truncate text-xs text-slate-500">Oda {operation.roomNames.join(", ")} · {operation.confirmationCode}</p>
                </div>
                <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold", info.style)}><Icon size={12} />{info.label}</span>
              </div>
              <p className="mb-0 mt-2 text-[11px] text-slate-400">Planlanan tarih: {formatBookingOperationDate(operation.scheduledDate)}</p>
            </article>
          );
        })}
        </div>
        {overview.remainingCount > 0 && <p className="mb-0 mt-3 text-right text-xs font-medium text-slate-500">+{overview.remainingCount} bekleyen işlem daha</p>}
      </>}
    </section>
  );
}
