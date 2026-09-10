import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Clock3 } from "lucide-react";
import { useState } from "react";

import type { BookingHistoryEntry } from "@otelpanel/contracts";

import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import type { BookingHistoryPanelProps } from "./BookingHistoryPanel.types.js";
import { formatBookingHistoryDateTime, getBookingHistoryPresentation } from "./bookingHistoryPresentation.js";

export function BookingHistoryPanel({ bookingId, currency, timezone }: BookingHistoryPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const historyQuery = useQuery({
    queryKey: ["booking-history", bookingId],
    queryFn: () => apiRequest<BookingHistoryEntry[]>(`/bookings/${bookingId}/history`),
    enabled: isOpen,
  });

  return (
    <section className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={`booking-history-${bookingId}`}
        onClick={() => setIsOpen((current) => !current)}
        className="focus-ring flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-slate-100/70"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Clock3 size={16} className="shrink-0 text-slate-400" />
          <span className="min-w-0">
            <strong className="block text-sm font-semibold text-slate-900">İşlem geçmişi</strong>
            <span className="mt-0.5 block truncate text-xs text-slate-500">{historyQuery.data ? `${historyQuery.data.length} işlem` : "Rezervasyonda yapılan değişiklikler"}</span>
          </span>
        </span>
        <ChevronDown className={cn("shrink-0 text-slate-400 transition-transform", isOpen && "rotate-180")} size={16} />
      </button>
      {isOpen && <div id={`booking-history-${bookingId}`} className="border-t border-slate-200 bg-white px-3 py-1">
        {historyQuery.isPending && <LoadingState embedded className="min-h-24 p-3" label="İşlem geçmişi yükleniyor…" />}
        {historyQuery.error && <ErrorState className="my-3" message={historyQuery.error.message} onAction={() => { void historyQuery.refetch(); }} />}
        {historyQuery.data?.length === 0 && <p className="my-4 text-center text-xs text-slate-500">Bu rezervasyon için kayıtlı işlem bulunmuyor.</p>}
        {historyQuery.data && historyQuery.data.length > 0 && <ol className="m-0 divide-y divide-slate-100 p-0">
          {historyQuery.data.map((entry) => {
            const presentation = getBookingHistoryPresentation(entry, currency);
            return <li key={entry.id} className="relative list-none py-3 pl-5">
              <span aria-hidden="true" className="absolute left-0 top-[18px] size-2 rounded-full bg-teal-500 ring-4 ring-teal-50" />
              <p className="m-0 text-sm font-medium text-slate-800">{presentation.title}</p>
              {presentation.description && <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">{presentation.description}</p>}
              <p className="mb-0 mt-1 text-[11px] text-slate-400">{formatBookingHistoryDateTime(entry.createdAt, timezone)} · {entry.actorName}</p>
            </li>;
          })}
        </ol>}
      </div>}
    </section>
  );
}
