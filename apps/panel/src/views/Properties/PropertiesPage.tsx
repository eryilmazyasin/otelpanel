import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, CheckCircle2, Clock3, LockKeyhole } from "lucide-react";
import { useState } from "react";

import type { PropertyOperationsSettings } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { Button } from "../../components/ui/Button.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";

export function PropertiesPage() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [businessDayCutoff, setBusinessDayCutoff] = useState(session?.property.businessDayCutoff.slice(0, 5) ?? "04:00");
  const mutation = useMutation({
    mutationFn: (value: string) => apiRequest<PropertyOperationsSettings>(`/properties/${session?.property.id}/operations`, {
      method: "PATCH",
      body: JSON.stringify({ businessDayCutoff: value }),
    }),
    onSuccess: async (settings) => {
      if (!session) return;
      setSession({
        ...session,
        property: { ...session.property, businessDayCutoff: settings.businessDayCutoff },
      });
      setBusinessDayCutoff(settings.businessDayCutoff.slice(0, 5));
      await queryClient.invalidateQueries({ queryKey: ["daily-cash-summary", session.property.id] });
    },
  });
  if (!session) return null;
  const savedBusinessDayCutoff = session.property.businessDayCutoff.slice(0, 5);

  const saveBusinessDayCutoff = async () => {
    if (businessDayCutoff === savedBusinessDayCutoff) return;
    const approved = await confirm({
      title: "İşletme günü saatini değiştir",
      description: `Yeni işletme günü ${businessDayCutoff}'te başlayacaktır. Değişiklik sonraki operasyonlara hemen uygulanır; daha önce kaydedilen kasa hareketlerinin işletme günü değişmez.`,
      confirmLabel: "Saati güncelle",
    });
    if (approved) mutation.mutate(businessDayCutoff);
  };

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

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="m-0 text-base font-semibold text-slate-900">Operasyon ayarları</h2>
          <p className="mb-0 mt-1 text-xs text-slate-500">Tesise özel iş günü kurallarını yönetin.</p>
        </div>
        <form
          className="p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void saveBusinessDayCutoff();
          }}
        >
          <div className="flex max-w-2xl items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
              <Clock3 size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="business-day-cutoff" className="text-sm font-medium text-slate-900">İşletme günü kapanış saati</label>
              <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Gece yarısından sonra yapılan işlemlerin hangi işletme gününe yazılacağını belirler. Örneğin 04:00 seçildiğinde işletme günü 04:00–ertesi gün 04:00 aralığıdır.</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <input
                  id="business-day-cutoff"
                  type="time"
                  required
                  step="60"
                  disabled={mutation.isPending}
                  value={businessDayCutoff}
                  onChange={(event) => {
                    setBusinessDayCutoff(event.target.value);
                    mutation.reset();
                  }}
                  className="focus-ring h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 disabled:cursor-wait disabled:bg-slate-50"
                />
                <Button disabled={mutation.isPending || !businessDayCutoff || businessDayCutoff === savedBusinessDayCutoff}>
                  {mutation.isPending ? "Kaydediliyor…" : "Kaydet"}
                </Button>
              </div>
              {mutation.error && <p className="mb-0 mt-3 text-sm text-red-600">{mutation.error.message}</p>}
              {mutation.isSuccess && businessDayCutoff === savedBusinessDayCutoff && <p className="mb-0 mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircle2 size={15} />Kapanış saati güncellendi.</p>}
            </div>
          </div>
        </form>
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
