import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";

import type { DailyOperationsSummary } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import { getPrintableOperations, resolveOperationsPrintKind } from "./operationsPrint.js";

const formatBusinessDate = (date: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  weekday: "long",
}).format(new Date(`${date}T12:00:00`));

export function OperationsPrintPage() {
  const { kind: kindParam } = useParams();
  const kind = resolveOperationsPrintKind(kindParam);
  const session = useAuthStore((state) => state.session);
  const propertyId = session?.property.id ?? "";
  const operationsQuery = useQuery({
    queryKey: ["booking-operations", propertyId],
    queryFn: () => apiRequest<DailyOperationsSummary>(`/bookings/operations?propertyId=${propertyId}`),
    enabled: Boolean(propertyId && kind),
    staleTime: 0,
  });

  if (!kind) return <Navigate to="/operations" replace />;

  const summary = operationsQuery.data;
  const items = summary ? getPrintableOperations(summary.operations, kind) : [];
  const title = kind === "arrivals" ? "Bugünkü geliş listesi" : "Bugünkü çıkış listesi";

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 print:bg-white print:p-0">
      <div className="print-hidden mx-auto mb-4 flex max-w-[1000px] items-center justify-between gap-3">
        <Link to="/operations" className="focus-ring inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-white"><ArrowLeft size={16} />Operasyona dön</Link>
        <Button variant="secondary" disabled={!summary} onClick={() => window.print()}><Printer size={15} />Yazdır</Button>
      </div>

      {operationsQuery.isLoading && <LoadingState className="mx-auto min-h-64 max-w-[1000px]" label="Liste hazırlanıyor…" />}
      {operationsQuery.error && <ErrorState className="mx-auto max-w-[1000px]" message={<>Liste hazırlanamadı: {operationsQuery.error.message}</>} onAction={() => operationsQuery.refetch()} />}

      {summary && <main className="print-document mx-auto max-w-[1000px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-end justify-between gap-6 border-b-2 border-slate-900 pb-5">
          <div><p className="m-0 text-lg font-semibold text-slate-950">{session?.property.name}</p><h1 className="mb-0 mt-2 text-2xl font-semibold tracking-tight text-slate-950">{title}</h1><p className="mb-0 mt-1 text-sm capitalize text-slate-500">{formatBusinessDate(summary.businessDate)}</p></div>
          <div className="text-right"><strong className="block text-2xl tabular-nums text-slate-950">{items.length}</strong><span className="text-xs text-slate-500">rezervasyon</span></div>
        </header>

        {items.length > 0 ? <div className="mt-6 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[800px] border-collapse text-left text-xs print:min-w-0">
            <thead className="border-y border-slate-300 bg-slate-50 text-slate-600"><tr><th className="w-8 px-2 py-2 font-medium">#</th><th className="px-2 py-2 font-medium">Misafir / Telefon</th><th className="px-2 py-2 font-medium">Oda</th><th className="px-2 py-2 font-medium">Rezervasyon</th><th className="px-2 py-2 font-medium">Hazırlık ve not</th></tr></thead>
            <tbody className="divide-y divide-slate-200">{items.map((operation, index) => {
              const readiness = operation.missingIdentityGuestCount === 0 && operation.unreadyRoomNames.length === 0;
              return <tr key={operation.bookingId} className="break-inside-avoid align-top">
                <td className="px-2 py-3 tabular-nums text-slate-400">{index + 1}</td>
                <td className="px-2 py-3"><strong className="block font-semibold text-slate-900">{operation.primaryGuestName ?? "Misafir atanmamış"}</strong><span className="mt-1 block text-slate-500">{operation.primaryGuestPhone ?? "Telefon yok"}</span></td>
                <td className="px-2 py-3 font-medium text-slate-800">{operation.roomNames.join(", ")}</td>
                <td className="px-2 py-3 font-medium text-slate-700">{operation.confirmationCode}</td>
                <td className="px-2 py-3"><span className={cn("block font-medium", kind === "arrivals" ? readiness ? "text-teal-700" : "text-orange-800" : "text-slate-600")}>{kind === "arrivals" ? readiness ? "Girişe hazır" : [operation.missingIdentityGuestCount > 0 ? `${operation.missingIdentityGuestCount} kimlik eksik` : "", operation.unreadyRoomNames.length > 0 ? `Hazır değil: ${operation.unreadyRoomNames.join(", ")}` : ""].filter(Boolean).join(" · ") : "Check-out bekliyor"}</span>{operation.notes && <span className={cn("mt-1.5 block whitespace-pre-wrap leading-5", operation.isImportantNote ? "font-semibold text-orange-900" : "text-slate-600")}>{operation.isImportantNote ? "Önemli: " : "Not: "}{operation.notes}</span>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div> : <div className="mt-6 rounded-lg border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">Bu işletme tarihinde yazdırılacak {kind === "arrivals" ? "geliş" : "çıkış"} bulunmuyor.</div>}

        <footer className="mt-8 flex justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-400"><span>OtelPanel operasyon çıktısı</span><span>İşletme tarihi: {summary.businessDate}</span></footer>
      </main>}
    </div>
  );
}
