import { Building2, CheckCircle2, LockKeyhole } from "lucide-react";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { useAuthStore } from "../../store/auth.js";

export function PropertiesPage() {
  const session = useAuthStore((state) => state.session);
  if (!session) return null;

  return (
    <PageContainer className="flex flex-col gap-6">
      <div>
        <p className="mb-1 text-sm font-medium text-teal-700">Ayarlar</p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Tesisler</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Otellerinizi ve tesise özel operasyon ayarlarını bu alandan yönetin.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="m-0 text-base font-semibold text-slate-900">Aktif tesis</h2>
        </div>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-lg bg-teal-50 text-teal-700">
              <Building2 size={21} />
            </div>
            <div>
              <p className="m-0 font-medium text-slate-900">{session.property.name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {session.property.timezone} · {session.property.currency} · İş günü {session.property.businessDayCutoff.slice(0, 5)}'te kapanır
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 size={14} /> Aktif
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <LockKeyhole size={19} />
          </div>
          <div className="flex-1">
            <h2 className="m-0 text-base font-semibold text-slate-900">Yeni tesis ekleme</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Yeni tesis açma hakkı hesabınızın paketindeki tesis kotasına bağlıdır. Pilot dönemde paket ve güvenlik kontrolleri destek ekibi tarafından tamamlandıktan sonra tesis etkinleştirilir.
            </p>
            <button
              type="button"
              disabled
              className="mt-4 inline-flex h-10 cursor-not-allowed items-center rounded-lg bg-slate-100 px-4 text-sm font-medium text-slate-500"
            >
              Pilot dönemde destek üzerinden
            </button>
          </div>
        </div>
      </section>
    </PageContainer>
  );
}
