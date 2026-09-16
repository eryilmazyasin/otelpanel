import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CheckCircle2, Clock3, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";

import type { PropertyOperationsSettings, PropertyTgaCredentialStatus, PropertyTgaSettings } from "@otelpanel/contracts";

import { PageContainer } from "../../components/layout/PageContainer.js";
import { PageHeader } from "../../components/layout/PageHeader.js";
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
  const [tgaEnabled, setTgaEnabled] = useState(false);
  const [tgaFacilityId, setTgaFacilityId] = useState("");
  const [tgaProvinceCode, setTgaProvinceCode] = useState("");
  const [tgaDistrictCode, setTgaDistrictCode] = useState("");
  const [tgaRoomCount, setTgaRoomCount] = useState("");
  const [tgaBedCount, setTgaBedCount] = useState("");
  const [tgaApiKey, setTgaApiKey] = useState("");
  const tgaQuery = useQuery({ queryKey: ["property-tga-settings", session?.property.id], queryFn: () => apiRequest<PropertyTgaSettings>(`/properties/${session?.property.id}/tga-settings`), enabled: Boolean(session?.property.id) });
  useEffect(() => { const settings = tgaQuery.data; if (!settings) return; setTgaEnabled(settings.isEnabled); setTgaFacilityId(settings.facilityId ?? ""); setTgaProvinceCode(settings.provinceCode ?? ""); setTgaDistrictCode(settings.districtCode ?? ""); setTgaRoomCount(settings.officialRoomCount?.toString() ?? ""); setTgaBedCount(settings.officialBedCount?.toString() ?? ""); }, [tgaQuery.data]);
  const tgaMutation = useMutation({ mutationFn: () => apiRequest<PropertyTgaSettings>(`/properties/${session?.property.id}/tga-settings`, { method: "PATCH", body: JSON.stringify({ isEnabled: tgaEnabled, facilityId: tgaFacilityId || null, provinceCode: tgaProvinceCode || null, districtCode: tgaDistrictCode || null, officialRoomCount: tgaRoomCount ? Number(tgaRoomCount) : null, officialBedCount: tgaBedCount ? Number(tgaBedCount) : null }) }), onSuccess: (settings) => { void queryClient.invalidateQueries({ queryKey: ["property-tga-settings", session?.property.id] }); setTgaEnabled(settings.isEnabled); } });
  const credentialQuery = useQuery({ queryKey: ["property-tga-credential", session?.property.id], queryFn: () => apiRequest<PropertyTgaCredentialStatus>(`/properties/${session?.property.id}/tga-test-credential`), enabled: Boolean(session?.property.id) });
  const credentialMutation = useMutation({ mutationFn: () => apiRequest<PropertyTgaCredentialStatus>(`/properties/${session?.property.id}/tga-test-credential`, { method: "PUT", body: JSON.stringify({ apiKey: tgaApiKey }) }), onSuccess: () => { setTgaApiKey(""); void queryClient.invalidateQueries({ queryKey: ["property-tga-credential", session?.property.id] }); } });
  const clearCredentialMutation = useMutation({ mutationFn: () => apiRequest<PropertyTgaCredentialStatus>(`/properties/${session?.property.id}/tga-test-credential`, { method: "DELETE" }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["property-tga-credential", session?.property.id] }); } });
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
      <PageHeader eyebrow="Ayarlar" title="Tesisler" description="Otellerinizi ve tesise özel operasyon ayarlarını bu alandan yönetin." icon={<Building2 size={21} />} />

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
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700">
            <CheckCircle2 size={14} /> Aktif
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4"><h2 className="m-0 text-base font-semibold text-slate-900">TGA test API anahtarı</h2><p className="mb-0 mt-1 text-xs text-slate-500">Bu tesisin anahtarı veritabanında şifreli saklanır; tekrar görüntülenmez.</p></div>
        <form className="flex max-w-3xl flex-wrap items-end gap-3 p-5" onSubmit={(event) => { event.preventDefault(); credentialMutation.mutate(); }}>
          <label className="min-w-64 flex-1 text-xs font-medium text-slate-600">Yeni test API anahtarı<input type="password" autoComplete="new-password" value={tgaApiKey} onChange={(event) => { setTgaApiKey(event.target.value); credentialMutation.reset(); }} placeholder={credentialQuery.data?.configured ? "Rotasyon için yeni anahtarı girin" : "TGA test API anahtarı"} disabled={credentialMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
          <Button loading={credentialMutation.isPending} disabled={tgaApiKey.trim().length < 8}>Kaydet / değiştir</Button>
          {credentialQuery.data?.configured && <Button type="button" variant="secondary" loading={clearCredentialMutation.isPending} onClick={async () => { if (await confirm({ title: "TGA test anahtarını kaldır", description: "Bu tesisin test gönderimleri duracaktır. Anahtar kalıcı olarak silinecek.", confirmLabel: "Anahtarı kaldır" })) clearCredentialMutation.mutate(); }}>Kaldır</Button>}
          <p className="basis-full mb-0 text-xs text-slate-500">Durum: {credentialQuery.data?.configured ? `Tanımlı (sürüm ${credentialQuery.data.credentialVersion})` : "Tanımlı değil"}</p>
          {(credentialMutation.error || clearCredentialMutation.error) && <p className="basis-full mb-0 text-sm text-red-600">{(credentialMutation.error ?? clearCredentialMutation.error)?.message}</p>}
        </form>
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
                <Button loading={mutation.isPending} disabled={!businessDayCutoff || businessDayCutoff === savedBusinessDayCutoff}>Kaydet</Button>
              </div>
              {mutation.error && <p className="mb-0 mt-3 text-sm text-red-600">{mutation.error.message}</p>}
              {mutation.isSuccess && businessDayCutoff === savedBusinessDayCutoff && <p className="mb-0 mt-3 inline-flex items-center gap-1.5 text-sm text-teal-700"><CheckCircle2 size={15} />Kapanış saati güncellendi.</p>}
            </div>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4"><h2 className="m-0 text-base font-semibold text-slate-900">TGA rapor ayarları</h2><p className="mb-0 mt-1 text-xs text-slate-500">Test ve aylık rapor hazırlığı için resmî kapasite bilgilerini girin. Bu değerler oda envanterinden hesaplanmaz.</p></div>
        <form className="grid max-w-3xl gap-4 p-5 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); tgaMutation.mutate(); }}>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800 sm:col-span-2"><input type="checkbox" checked={tgaEnabled} onChange={(event) => { setTgaEnabled(event.target.checked); tgaMutation.reset(); }} />TGA raporlamasını etkinleştir</label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">TGA tesis UUID<input value={tgaFacilityId} onChange={(event) => setTgaFacilityId(event.target.value)} placeholder="TGA’nın verdiği tesis UUID’si" disabled={tgaMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />{tgaEnabled && !tgaFacilityId && <span className="mt-1 block text-red-600">Etkinleştirmek için zorunludur.</span>}</label>
          <label className="text-xs font-medium text-slate-600">İl kodu<input value={tgaProvinceCode} onChange={(event) => setTgaProvinceCode(event.target.value)} placeholder="07" disabled={tgaMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />{tgaEnabled && !tgaProvinceCode && <span className="mt-1 block text-red-600">Etkinleştirmek için zorunludur.</span>}</label>
          <label className="text-xs font-medium text-slate-600">İlçe kodu<input value={tgaDistrictCode} onChange={(event) => setTgaDistrictCode(event.target.value)} placeholder="0123" disabled={tgaMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />{tgaEnabled && !tgaDistrictCode && <span className="mt-1 block text-red-600">Etkinleştirmek için zorunludur.</span>}</label>
          <label className="text-xs font-medium text-slate-600">Resmî oda sayısı<input type="number" min="0" value={tgaRoomCount} onChange={(event) => setTgaRoomCount(event.target.value)} disabled={tgaMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />{tgaEnabled && !tgaRoomCount && <span className="mt-1 block text-red-600">Etkinleştirmek için zorunludur.</span>}</label>
          <label className="text-xs font-medium text-slate-600">Resmî yatak sayısı<input type="number" min="0" value={tgaBedCount} onChange={(event) => setTgaBedCount(event.target.value)} disabled={tgaMutation.isPending} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />{tgaEnabled && !tgaBedCount && <span className="mt-1 block text-red-600">Etkinleştirmek için zorunludur.</span>}</label>
          <div className="sm:col-span-2"><Button loading={tgaMutation.isPending} disabled={tgaEnabled && (!tgaProvinceCode || !tgaDistrictCode || !tgaRoomCount || !tgaBedCount)}>TGA ayarlarını kaydet</Button>{tgaMutation.error && <p className="mb-0 mt-3 text-sm text-red-600">{tgaMutation.error.message}</p>}{tgaMutation.isSuccess && <p className="mb-0 mt-3 text-sm text-teal-700">TGA ayarları güncellendi.</p>}</div>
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
