import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";

import type { AuditLogEntry } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
import { EmptyState } from "../../components/ui/EmptyState.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import { formatAuditDateTime, getAuditActionLabel, getAuditEntityLabel } from "./auditPresentation.js";

export function AuditPage() {
  const session = useAuthStore((state) => state.session);
  const activityQuery = useQuery({
    queryKey: ["property-activity", session?.property.id],
    queryFn: () => apiRequest<AuditLogEntry[]>(`/properties/${session?.property.id}/activity`),
    enabled: Boolean(session?.property.id),
  });

  return (
    <PageContainer className="flex flex-col gap-6 pb-24 lg:pb-0">
      <PageHeader eyebrow="Yönetim" title="İşlem geçmişi" description="Tesiste gerçekleştirilen son yönetim ve operasyon işlemlerini görüntüleyin." icon={<History size={21} />} />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div><h2 className="m-0 text-base font-semibold text-slate-900">Son işlemler</h2><p className="mb-0 mt-1 text-xs text-slate-500">En yeni 50 denetim kaydı</p></div>
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><History size={19} /></div>
        </div>

        {activityQuery.isLoading && <LoadingState embedded label="İşlem geçmişi yükleniyor…" />}
        {activityQuery.error && <ErrorState className="m-4" message={<>İşlem geçmişi yüklenemedi: {activityQuery.error.message}</>} onAction={() => activityQuery.refetch()} />}
        {activityQuery.data?.length === 0 && <EmptyState embedded title="Henüz kayıtlı işlem bulunmuyor" description="Yönetim ve operasyon değişiklikleri yapıldığında burada listelenecek." icon={<History size={28} />} />}
        {activityQuery.data && activityQuery.data.length > 0 && <>
          <div className="hidden lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="w-[30%] px-5 py-3">İşlem</th><th className="w-[20%] px-5 py-3">Kayıt</th><th className="w-[24%] px-5 py-3">Kullanıcı</th><th className="w-[26%] px-5 py-3 text-right">Tarih</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {activityQuery.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="truncate px-5 py-4 font-medium text-slate-900" title={getAuditActionLabel(entry.action)}>{getAuditActionLabel(entry.action)}</td>
                    <td className="truncate px-5 py-4 text-slate-600" title={getAuditEntityLabel(entry.entityType)}>{getAuditEntityLabel(entry.entityType)}</td>
                    <td className="truncate px-5 py-4 text-slate-600" title={entry.actorName}>{entry.actorName}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-right text-slate-500">{formatAuditDateTime(entry.createdAt, session?.property.timezone ?? "Europe/Istanbul")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ol className="m-0 list-none divide-y divide-slate-100 p-0 lg:hidden">
            {activityQuery.data.map((entry) => <li key={entry.id} className="relative py-4 pl-12 pr-4">
              <span className="absolute left-4 top-4 grid size-7 place-items-center rounded-full bg-teal-50 text-teal-700"><History size={13} /></span>
              <div className="flex items-start justify-between gap-3"><p className="m-0 min-w-0 text-sm font-semibold text-slate-900">{getAuditActionLabel(entry.action)}</p><time className="shrink-0 text-right text-[11px] leading-4 text-slate-400">{formatAuditDateTime(entry.createdAt, session?.property.timezone ?? "Europe/Istanbul")}</time></div>
              <p className="mb-0 mt-1 text-xs text-slate-500">{getAuditEntityLabel(entry.entityType)} · {entry.actorName}</p>
            </li>)}
          </ol>
        </>}
      </section>
    </PageContainer>
  );
}
