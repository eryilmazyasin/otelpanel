import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { Archive, CalendarDays, CreditCard, Mail, Pencil, Phone, RotateCcw, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { IdentityReveal } from "../../components/ui/IdentityReveal.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import { CustomerEditForm } from "./CustomerEditForm.js";
import type { CustomerDetail, CustomerDrawerProps } from "./Customers.types.js";
import { bookingStatusLabels, customerStatusInfo } from "./customerStatusStyles.js";

const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy, EEE", { locale: tr });

export function CustomerDrawer({ customer, propertyId, open, onOpenChange }: CustomerDrawerProps) {
  const role = useAuthStore((state) => state.session?.role);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [isEditing, setIsEditing] = useState(false);
  const [isEditDirty, setIsEditDirty] = useState(false);
  const detailQuery = useQuery({
    queryKey: ["customer", propertyId, customer?.id],
    queryFn: () => apiRequest<CustomerDetail>(`/guests/${customer?.id}?propertyId=${propertyId}`),
    enabled: open && Boolean(customer?.id),
  });
  const detail = detailQuery.data;
  const archiveMutation = useMutation({
    mutationFn: (action: "archive" | "restore") => apiRequest(`/guests/${detail?.id}/${action}?propertyId=${propertyId}`, {
      method: "POST",
      body: JSON.stringify({ version: detail?.version }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["customers", propertyId] });
      onOpenChange(false);
    },
  });
  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && isEditing && isEditDirty && !await confirm({
      title: "Misafir düzenlemesinden çık",
      description: "Kaydedilmemiş misafir değişiklikleri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    if (!nextOpen) {
      setIsEditing(false);
      setIsEditDirty(false);
      archiveMutation.reset();
    }
    onOpenChange(nextOpen);
  };

  return (
    <Drawer title={detail ? `${detail.firstName} ${detail.lastName}` : customer ? `${customer.firstName} ${customer.lastName}` : "Misafir"} description="İletişim ve konaklama geçmişi" open={open} onOpenChange={closeSafely}>
      {detailQuery.isLoading && <LoadingState embedded className="min-h-32 p-4" label="Misafir bilgileri yükleniyor…" />}
      {detailQuery.error && <ErrorState message={detailQuery.error.message} onAction={() => { void detailQuery.refetch(); }} />}
      {detail && (isEditing ? (
        <CustomerEditForm
          customer={detail}
          propertyId={propertyId}
          onCancel={() => setIsEditing(false)}
          onDirtyChange={setIsEditDirty}
          onSaved={() => setIsEditing(false)}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", customerStatusInfo[detail.status].className)}>{customerStatusInfo[detail.status].label}</span>
            {!detail.isArchived && <Button size="sm" variant="secondary" onClick={() => setIsEditing(true)}><Pencil size={14} /> Düzenle</Button>}
          </div>

          <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm sm:grid-cols-2">
            <div><dt className="flex items-center gap-1.5 text-xs text-slate-400"><Phone size={13} /> Telefon</dt><dd className="m-0 mt-1 font-medium text-slate-700">{detail.phone || "Eklenmemiş"}</dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-slate-400"><Mail size={13} /> E-posta</dt><dd className="m-0 mt-1 truncate font-medium text-slate-700">{detail.email || "Eklenmemiş"}</dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-slate-400"><ShieldCheck size={13} /> Kimlik bilgisi</dt><dd className="m-0 mt-1 font-medium text-slate-700"><IdentityReveal key={detail.id} revealPath={`/guests/${detail.id}/identity/reveal?propertyId=${propertyId}`} hasIdentityNumber={detail.hasIdentityNumber} /></dd></div>
            <div><dt className="flex items-center gap-1.5 text-xs text-slate-400"><CreditCard size={13} /> Konaklama</dt><dd className="m-0 mt-1 font-medium text-slate-700">{detail.completedStayCount} tamamlandı · {detail.bookingCount} rezervasyon</dd></div>
          </dl>

          <section>
            <h3 className="m-0 text-sm font-semibold text-slate-900">Rezervasyon geçmişi</h3>
            <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {detail.bookings.map((booking) => (
                <div key={booking.id} className="flex items-start gap-3 p-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><CalendarDays size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-slate-800">{booking.roomNames.join(", ")}</strong><span className="text-xs font-medium text-slate-500">{bookingStatusLabels[booking.status]}</span></span>
                    <span className="mt-1 block text-xs text-slate-500">{formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}</span>
                    <span className="mt-1 block text-[11px] text-slate-400">{booking.confirmationCode}</span>
                  </span>
                </div>
              ))}
              {detail.bookings.length === 0 && <p className="m-0 p-4 text-center text-xs text-slate-500">Bu misafir için henüz rezervasyon bulunmuyor.</p>}
            </div>
          </section>

          {role === "owner" && <section className="border-t border-slate-200 pt-5">
            {detail.isArchived ? (
              <Button size="sm" variant="secondary" disabled={archiveMutation.isPending} onClick={() => archiveMutation.mutate("restore")}><RotateCcw size={14} /> Misafiri geri yükle</Button>
            ) : (
              <Button size="sm" variant="danger" disabled={archiveMutation.isPending} onClick={async () => {
                const confirmed = await confirm({
                  title: "Misafiri arşivle",
                  description: "Geçmiş rezervasyonlar korunacak ve misafir yeni rezervasyon seçimlerinde gösterilmeyecektir.",
                  confirmLabel: "Arşivle",
                  variant: "danger",
                });
                if (confirmed) archiveMutation.mutate("archive");
              }}><Archive size={14} /> Misafiri arşivle</Button>
            )}
            {archiveMutation.error && <p className="mb-0 mt-2 text-xs text-red-600">{archiveMutation.error.message}</p>}
          </section>}
        </div>
      ))}
    </Drawer>
  );
}
