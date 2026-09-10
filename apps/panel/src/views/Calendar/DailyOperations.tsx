import { ArrowRight, CalendarCheck2 } from "lucide-react";
import { Link } from "react-router-dom";

import type { BookingOperation } from "@otelpanel/contracts";

import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { cn } from "../../lib/cn.js";
import type { DailyOperationsProps } from "./DailyOperations.types.js";
import { bookingOperationKindInfo } from "./bookingOperationPresentation.js";
import { getDailyOperationsOverview } from "./dailyOperationsOverview.js";

const occupancyRateFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

export function DailyOperations({ summary, isLoading, hasError, onRetry }: DailyOperationsProps) {
  const operations = summary?.operations ?? [];
  const overview = getDailyOperationsOverview(operations);
  const occupancy = summary?.occupancy;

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

      {isLoading && <LoadingState embedded className="mt-3 min-h-24 p-4" label="Operasyonlar yükleniyor…" />}
      {hasError && <ErrorState className="mt-3" message="Günlük operasyon bilgileri yüklenemedi." onAction={onRetry} />}
      {!isLoading && !hasError && occupancy && <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {(Object.keys(bookingOperationKindInfo) as BookingOperation["kind"][]).map((kind) => {
            const info = bookingOperationKindInfo[kind];
            const Icon = info.icon;
            return <div key={kind} className={cn("flex items-center justify-between gap-2 rounded-lg px-3 py-2", info.style)}><span className="inline-flex items-center gap-1.5 text-xs font-medium"><Icon size={13} />{info.label}</span><strong className="text-sm">{overview.counts[kind]}</strong></div>;
          })}
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-teal-100 bg-teal-50/70 px-4 py-3">
          <div>
            <span className="block text-[11px] font-medium text-teal-700">Günlük doluluk</span>
            <strong className="mt-0.5 block text-xl font-semibold tabular-nums text-slate-900">%{occupancyRateFormatter.format(occupancy.occupancyRate)}</strong>
          </div>
          <div className="text-right text-[11px] leading-5 text-slate-500">
            <strong className="block text-xs font-semibold text-slate-700">{occupancy.occupiedRooms} / {occupancy.sellableRooms} oda dolu</strong>
            <span>{occupancy.vacantRooms} boş{occupancy.outOfServiceRooms > 0 ? ` · ${occupancy.outOfServiceRooms} satış dışı` : ""}{occupancy.inactiveRooms > 0 ? ` · ${occupancy.inactiveRooms} pasif` : ""}</span>
          </div>
        </div>
      </div>}
    </section>
  );
}
