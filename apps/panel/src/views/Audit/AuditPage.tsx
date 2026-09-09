import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";

import type { AuditLogEntry } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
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
      <div>
        <p className="mb-1 text-sm font-medium text-teal-700">Yönetim</p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">İşlem geçmişi</h1>
        <p className="mb-0 mt-2 max-w-2xl text-sm leading-6 text-slate-600">Tesiste gerçekleştirilen son yönetim ve operasyon işlemlerini görüntüleyin.</p>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div><h2 className="m-0 text-base font-semibold text-slate-900">Son işlemler</h2><p className="mb-0 mt-1 text-xs text-slate-500">En yeni 50 denetim kaydı</p></div>
          <div className="grid size-10 place-items-center rounded-lg bg-teal-50 text-teal-700"><History size={19} /></div>
        </div>

        {activityQuery.isLoading && <p className="m-0 p-8 text-center text-sm text-slate-500">İşlem geçmişi yükleniyor…</p>}
        {activityQuery.error && <p role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">İşlem geçmişi yüklenemedi: {activityQuery.error.message}</p>}
        {activityQuery.data?.length === 0 && <p className="m-0 p-8 text-center text-sm text-slate-500">Henüz kayıtlı işlem bulunmuyor.</p>}
        {activityQuery.data && activityQuery.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500"><tr><th className="px-5 py-3">İşlem</th><th className="px-5 py-3">Kayıt</th><th className="px-5 py-3">Kullanıcı</th><th className="px-5 py-3 text-right">Tarih</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {activityQuery.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-4 font-medium text-slate-900">{getAuditActionLabel(entry.action)}</td>
                    <td className="px-5 py-4 text-slate-600">{getAuditEntityLabel(entry.entityType)}</td>
                    <td className="px-5 py-4 text-slate-600">{entry.actorName}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-right text-slate-500">{formatAuditDateTime(entry.createdAt, session?.property.timezone ?? "Europe/Istanbul")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PageContainer>
  );
}
