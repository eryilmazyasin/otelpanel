import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { tr } from "date-fns/locale";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";

import { getBusinessDate } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { ReservationDrawerProps } from "../../types.js";
import type { ReservationFormValues } from "./Calendar.types.js";
import { BookingStayEditor } from "./BookingStayEditor.js";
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

const formatStayDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy, EEE", { locale: tr });

export function ReservationDrawer({ booking, selection, rooms, open, onOpenChange }: ReservationDrawerProps) {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
  const [isEditingStay, setIsEditingStay] = useState(false);
  const [isStayEditorDirty, setIsStayEditorDirty] = useState(false);
  const today = format(new Date(), "yyyy-MM-dd");
  const businessDate = session
    ? getBusinessDate(new Date(), session.property.timezone, session.property.businessDayCutoff)
    : today;
  const form = useForm<ReservationFormValues>({
    resolver: zodResolver(reservationFormSchema),
    defaultValues: {
      status: "confirmed",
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
  const isCreateDirty = form.formState.isDirty;

  useEffect(() => {
    if (!open || booking) return;
    const checkIn = selection?.checkIn ?? today;
    form.reset({
      status: "confirmed",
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
    if (!nextOpen && isCreateDirty && !booking && !window.confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
    onOpenChange(nextOpen);
  };
  const closeExistingSafely = (nextOpen: boolean) => {
    if (!nextOpen && isEditingStay && isStayEditorDirty && !window.confirm("Rezervasyondaki kaydedilmemiş değişiklikler silinsin mi?")) return;
    if (!nextOpen) {
      setIsEditingStay(false);
      setIsStayEditorDirty(false);
    }
    onOpenChange(nextOpen);
  };

  const createMutation = useMutation({
    mutationFn: (values: ReservationFormValues) => apiRequest("/bookings", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        propertyId: session?.property.id,
        status: values.status,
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
      form.reset();
      onOpenChange(false);
    },
  });

  const actionMutation = useMutation({
    mutationFn: (action: "confirm" | "check-in" | "check-out" | "cancel") => apiRequest(`/bookings/${booking?.id}/${action}`, {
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
    const hasFutureArrival = booking.rooms.some((room) => room.checkIn > businessDate);
    const isEarlyCheckout = booking.rooms.some((room) => room.checkOut > businessDate);
    const checkout = () => {
      if (isEarlyCheckout && !window.confirm("Planlanan çıkış tarihi henüz gelmedi. Erken check-out yapılsın mı? Oda kirli durumuna geçirilecek ve folyo kapatılacaktır.")) return;
      actionMutation.mutate("check-out");
    };

    return (
      <Drawer title={booking.primaryGuest ? `${booking.primaryGuest.firstName} ${booking.primaryGuest.lastName}` : booking.confirmationCode} description={`${booking.confirmationCode} · ${statusLabels[booking.status]}`} open={open} onOpenChange={closeExistingSafely}>
        {isEditingStay ? <BookingStayEditor booking={booking} rooms={rooms} onCancel={() => setIsEditingStay(false)} onDirtyChange={setIsStayEditorDirty} onSaved={() => { setIsEditingStay(false); onOpenChange(false); }} /> : <>
        <div className="grid grid-cols-2 gap-3">
          {booking.rooms.map((room) => (
            <div key={room.id} className="rounded-lg border border-slate-200 p-3">
              <p className="m-0 text-xs text-slate-400">Oda</p><p className="mb-0 mt-1 text-sm font-semibold">{room.roomName}</p>
              <dl className="mb-0 mt-3 grid gap-2 text-xs">
                <div><dt className="text-slate-400">Giriş</dt><dd className="m-0 mt-0.5 font-medium text-slate-700">{formatStayDate(room.checkIn)}</dd></div>
                <div><dt className="text-slate-400">Çıkış</dt><dd className="m-0 mt-0.5 font-medium text-slate-700">{formatStayDate(room.checkOut)}</dd></div>
              </dl>
              <p className="mb-0 mt-3 border-t border-slate-100 pt-2 text-xs font-medium text-slate-600">
                {differenceInCalendarDays(new Date(`${room.checkOut}T12:00:00`), new Date(`${room.checkIn}T12:00:00`))} gece
              </p>
            </div>
          ))}
        </div>
        {booking.notes && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{booking.notes}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {(booking.status === "tentative" || booking.status === "confirmed" || booking.status === "checked_in") && <Button variant="secondary" onClick={() => setIsEditingStay(true)}><Pencil size={14} /> Rezervasyonu düzenle</Button>}
          {booking.status === "tentative" && <Button onClick={() => actionMutation.mutate("confirm")}>Rezervasyonu onayla</Button>}
          {booking.status === "confirmed" && <Button disabled={hasFutureArrival} title={hasFutureArrival ? "Planlanan giriş tarihinden önce check-in yapılamaz." : undefined} onClick={() => actionMutation.mutate("check-in")}>Check-in yap</Button>}
          {booking.status === "checked_in" && <Button onClick={checkout}>Check-out yap</Button>}
          {(booking.status === "confirmed" || booking.status === "tentative") && <Button variant="danger" onClick={() => window.confirm("Rezervasyon iptal edilsin mi?") && actionMutation.mutate("cancel")}>İptal et</Button>}
        </div>
        {hasFutureArrival && booking.status === "confirmed" && <p className="mt-2 text-xs text-amber-700">Planlanan giriş tarihinden önce check-in yapılamaz.</p>}
        {actionMutation.error && <p className="text-sm text-red-600">{actionMutation.error.message}</p>}
        {booking.folioId && <FolioPanel folioId={booking.folioId} bookingStatus={booking.status} />}
        </>}
      </Drawer>
    );
  }

  return (
    <Drawer title="Yeni rezervasyon" description="Misafir ve konaklama bilgilerini kontrol ederek kaydedin." open={open} onOpenChange={closeSafely}>
      <form onSubmit={form.handleSubmit((values) => createMutation.mutate(values))} className="space-y-6">
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-slate-900">Rezervasyon durumu</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`focus-within:ring-2 focus-within:ring-teal-700 focus-within:ring-offset-2 cursor-pointer rounded-lg border p-3 ${form.watch("status") === "confirmed" ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-white"}`}>
              <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
                <input {...form.register("status")} type="radio" value="confirmed" className="accent-indigo-600" /> Onaylı rezervasyon
              </span>
              <span className="mt-1.5 block pl-5 text-xs leading-5 text-slate-500">Kesin rezervasyon olarak kaydedilir ve oda bloke edilir.</span>
            </label>
            <label className={`focus-within:ring-2 focus-within:ring-teal-700 focus-within:ring-offset-2 cursor-pointer rounded-lg border p-3 ${form.watch("status") === "tentative" ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"}`}>
              <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
                <input {...form.register("status")} type="radio" value="tentative" className="accent-amber-600" /> Opsiyon
              </span>
              <span className="mt-1.5 block pl-5 text-xs leading-5 text-slate-500">Siz onaylayana veya iptal edene kadar oda manuel olarak bloke edilir.</span>
            </label>
          </div>
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-900">Misafir</legend>
          <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} aria-invalid={Boolean(form.formState.errors.firstName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.firstName.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} aria-invalid={Boolean(form.formState.errors.lastName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.lastName.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} aria-invalid={Boolean(form.formState.errors.phone)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.phone && <span className="mt-1 block text-red-600">{form.formState.errors.phone.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" aria-invalid={Boolean(form.formState.errors.email)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.email && <span className="mt-1 block text-red-600">{form.formState.errors.email.message}</span>}</label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">T.C. kimlik / pasaport numarası<input {...form.register("identityNumber")} aria-invalid={Boolean(form.formState.errors.identityNumber)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.identityNumber && <span className="mt-1 block text-red-600">{form.formState.errors.identityNumber.message}</span>}<span className="mt-1 block font-normal text-slate-400">Belge görseli saklanmaz; numara şifrelenerek kaydedilir.</span></label>
        </fieldset>

        <fieldset>
          <div className="mb-3 flex items-center justify-between"><legend className="text-sm font-semibold text-slate-900">Odalar</legend><Button type="button" size="sm" variant="ghost" onClick={() => fields.append({ roomId: rooms[0]?.id ?? "", checkIn: today, checkOut: format(addDays(new Date(), 1), "yyyy-MM-dd"), nightlyRate: 0 })}><Plus size={14} /> Oda ekle</Button></div>
          <div className="space-y-3">
            {fields.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-room-${index}`}>Oda</label><Controller control={form.control} name={`rooms.${index}.roomId`} render={({ field: roomField }) => <Select id={`booking-room-${index}`} name={roomField.name} value={roomField.value} onValueChange={roomField.onChange} options={rooms.map((room) => ({ value: room.id, label: `${room.name} · ${room.roomTypeName}` }))} ariaLabel={`${index + 1}. oda`} invalid={Boolean(form.formState.errors.rooms?.[index]?.roomId)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.roomId && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.roomId?.message}</span>}</div>
                <label className="text-xs font-medium text-slate-600">Gecelik fiyat<input {...form.register(`rooms.${index}.nightlyRate`, { valueAsNumber: true })} type="number" min="0" step="0.01" aria-invalid={Boolean(form.formState.errors.rooms?.[index]?.nightlyRate)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.rooms?.[index]?.nightlyRate && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.nightlyRate?.message}</span>}</label>
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-check-in-${index}`}>Giriş</label><Controller control={form.control} name={`rooms.${index}.checkIn`} render={({ field: dateField }) => <DatePicker id={`booking-check-in-${index}`} value={dateField.value} onValueChange={dateField.onChange} ariaLabel={`${index + 1}. oda giriş tarihi`} invalid={Boolean(form.formState.errors.rooms?.[index]?.checkIn)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.checkIn && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.checkIn?.message}</span>}</div>
                <div className="text-xs font-medium text-slate-600"><label htmlFor={`booking-check-out-${index}`}>Çıkış</label><Controller control={form.control} name={`rooms.${index}.checkOut`} render={({ field: dateField }) => <DatePicker id={`booking-check-out-${index}`} value={dateField.value} onValueChange={dateField.onChange} ariaLabel={`${index + 1}. oda çıkış tarihi`} invalid={Boolean(form.formState.errors.rooms?.[index]?.checkOut)} className="mt-1.5" />} />{form.formState.errors.rooms?.[index]?.checkOut && <span className="mt-1 block text-red-600">{form.formState.errors.rooms[index]?.checkOut?.message}</span>}</div>
                {fields.fields.length > 1 && <Button type="button" size="sm" variant="ghost" className="justify-self-start text-red-600" onClick={() => fields.remove(index)}><Trash2 size={14} /> Odayı çıkar</Button>}
              </div>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs font-medium text-slate-600">Resepsiyon notu<textarea {...form.register("notes")} rows={3} aria-invalid={Boolean(form.formState.errors.notes)} className="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.notes && <span className="mt-1 block text-red-600">{form.formState.errors.notes.message}</span>}</label>
        {createMutation.error && <p className="text-sm text-red-600">{createMutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5"><Button type="button" variant="secondary" onClick={() => closeSafely(false)}>Vazgeç</Button><Button disabled={createMutation.isPending}>{createMutation.isPending ? "Kaydediliyor…" : "Rezervasyonu kaydet"}</Button></div>
      </form>
    </Drawer>
  );
}
