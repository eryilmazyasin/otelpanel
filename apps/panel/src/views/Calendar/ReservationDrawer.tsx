import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { ReservationDrawerProps } from "../../types.js";
import type { ReservationFormValues } from "./Calendar.types.js";
import { FolioPanel } from "./FolioPanel.js";
import { reservationFormSchema } from "./reservationForm.js";

const statusLabels = {
  tentative: "Opsiyon",
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;

export function ReservationDrawer({ booking, selection, rooms, open, onOpenChange }: ReservationDrawerProps) {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const form = useForm<ReservationFormValues>({
    resolver: zodResolver(reservationFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      identityNumber: "",
      notes: "",
      rooms: [{ roomId: "", checkIn: today, checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"), nightlyRate: 0 }],
    },
  });
  const fields = useFieldArray({ control: form.control, name: "rooms" });

  useEffect(() => {
    if (!open || booking) return;
    const checkIn = selection?.checkIn ?? today;
    form.reset({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      identityNumber: "",
      notes: "",
      rooms: [{
        roomId: selection?.roomId ?? rooms[0]?.id ?? "",
        checkIn,
        checkOut: format(addDays(new Date(`${checkIn}T12:00:00`), 1), "yyyy-MM-dd"),
        nightlyRate: 0,
      }],
    });
  }, [booking, form, open, rooms, selection, today]);

  const closeSafely = (nextOpen: boolean) => {
    if (!nextOpen && form.formState.isDirty && !booking && !window.confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
    onOpenChange(nextOpen);
  };

  const createMutation = useMutation({
    mutationFn: (values: ReservationFormValues) => apiRequest("/bookings", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        propertyId: session?.property.id,
        status: "confirmed",
        currency: session?.property.currency,
        source: "direct",
        notes: values.notes || undefined,
        primaryGuest: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email || undefined,
          phone: values.phone || undefined,
          identityType: values.identityNumber ? "national_id" : undefined,
          identityNumber: values.identityNumber || undefined,
        },
        rooms: values.rooms.map((room) => ({
          roomId: room.roomId,
          checkIn: room.checkIn,
          checkOut: room.checkOut,
          nightlyRateMinor: Math.round(Number(room.nightlyRate) * 100).toString(),
        })),
      }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      closeSafely(false);
      form.reset();
    },
  });

  const actionMutation = useMutation({
    mutationFn: (action: "check-in" | "check-out" | "cancel") => apiRequest(`/bookings/${booking?.id}/${action}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ version: booking?.version }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
      ]);
      onOpenChange(false);
    },
  });

  if (booking) {
    return (
      <Drawer title={booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode} description={`${booking.confirmationCode} · ${statusLabels[booking.status]}`} open={open} onOpenChange={onOpenChange}>
        <div className="grid grid-cols-2 gap-3">
          {booking.rooms.map((room) => (
            <div key={room.id} className="rounded-lg border border-slate-200 p-3">
              <p className="m-0 text-xs text-slate-400">Oda</p><p className="mb-0 mt-1 text-sm font-semibold">{room.roomName}</p>
              <p className="mb-0 mt-2 text-xs text-slate-500">{room.checkIn} → {room.checkOut}</p>
            </div>
          ))}
        </div>
        {booking.notes && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{booking.notes}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {booking.status === "confirmed" && <Button onClick={() => actionMutation.mutate("check-in")}>Check-in yap</Button>}
          {booking.status === "checked_in" && <Button onClick={() => actionMutation.mutate("check-out")}>Check-out yap</Button>}
          {(booking.status === "confirmed" || booking.status === "tentative") && <Button variant="danger" onClick={() => window.confirm("Rezervasyon iptal edilsin mi?") && actionMutation.mutate("cancel")}>İptal et</Button>}
        </div>
        {actionMutation.error && <p className="text-sm text-red-600">{actionMutation.error.message}</p>}
        {booking.folioId && <FolioPanel folioId={booking.folioId} bookingStatus={booking.status} />}
      </Drawer>
    );
  }

  return (
    <Drawer title="Yeni rezervasyon" description="Misafir ve konaklama bilgilerini kontrol ederek kaydedin." open={open} onOpenChange={closeSafely}>
      <form onSubmit={form.handleSubmit((values) => createMutation.mutate(values))} className="space-y-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-900">Misafir</legend>
          <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">T.C. kimlik / pasaport numarası<input {...form.register("identityNumber")} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /><span className="mt-1 block font-normal text-slate-400">Belge görseli saklanmaz; numara şifrelenerek kaydedilir.</span></label>
        </fieldset>

        <fieldset>
          <div className="mb-3 flex items-center justify-between"><legend className="text-sm font-semibold text-slate-900">Odalar</legend><Button type="button" size="sm" variant="ghost" onClick={() => fields.append({ roomId: rooms[0]?.id ?? "", checkIn: today, checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"), nightlyRate: 0 })}><Plus size={14} /> Oda ekle</Button></div>
          <div className="space-y-3">
            {fields.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">Oda<select {...form.register(`rooms.${index}.roomId`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">{rooms.map((room) => <option key={room.id} value={room.id}>{room.name} · {room.roomTypeName}</option>)}</select></label>
                <label className="text-xs font-medium text-slate-600">Gecelik fiyat<input {...form.register(`rooms.${index}.nightlyRate`, { valueAsNumber: true })} type="number" min="0" step="0.01" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600">Giriş<input {...form.register(`rooms.${index}.checkIn`)} type="date" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
                <label className="text-xs font-medium text-slate-600">Çıkış<input {...form.register(`rooms.${index}.checkOut`)} type="date" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
                {fields.fields.length > 1 && <Button type="button" size="sm" variant="ghost" className="justify-self-start text-red-600" onClick={() => fields.remove(index)}><Trash2 size={14} /> Odayı çıkar</Button>}
              </div>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs font-medium text-slate-600">Resepsiyon notu<textarea {...form.register("notes")} rows={3} className="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm" /></label>
        {Object.keys(form.formState.errors).length > 0 && <p className="text-sm text-red-600">Zorunlu alanları ve tarihleri kontrol edin.</p>}
        {createMutation.error && <p className="text-sm text-red-600">{createMutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5"><Button type="button" variant="secondary" onClick={() => closeSafely(false)}>Vazgeç</Button><Button disabled={createMutation.isPending}>{createMutation.isPending ? "Kaydediliyor…" : "Rezervasyonu kaydet"}</Button></div>
      </form>
    </Drawer>
  );
}
