import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { IdentityInput } from "../../components/ui/IdentityInput.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import type { BookingStayEditorProps, BookingStayFormValues } from "./Calendar.types.js";
import { bookingStayFormSchema } from "./reservationForm.js";

export function BookingStayEditor({ booking, rooms, onCancel, onDirtyChange, onSaved }: BookingStayEditorProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const canEditStay = booking.status === "confirmed";
  const primaryBookingGuest = booking.guests.find((guest) => guest.isPrimary);
  const form = useForm<BookingStayFormValues>({
    resolver: zodResolver(bookingStayFormSchema),
    defaultValues: {
      firstName: booking.primaryGuest?.firstName ?? "",
      lastName: booking.primaryGuest?.lastName ?? "",
      phone: booking.primaryGuest?.phone ?? "",
      email: booking.primaryGuest?.email ?? "",
      identityType: booking.primaryGuest?.identityType ?? "national_id",
      identityNumber: "",
      additionalGuests: booking.guests.filter((guest) => !guest.isPrimary).map((guest) => ({
        id: guest.id,
        firstName: guest.firstName,
        lastName: guest.lastName,
        phone: guest.phone ?? "",
        email: guest.email ?? "",
        identityType: guest.identityType ?? "national_id",
        identityNumber: "",
      })),
      notes: booking.notes ?? "",
      isImportantNote: booking.isImportantNote,
      rooms: booking.rooms.map((room) => ({
        roomId: room.roomId,
        checkIn: room.checkIn,
        checkOut: room.checkOut,
        nightlyRate: Number(room.nightlyRateMinor) / 100,
      })),
    },
  });
  const fields = useFieldArray({ control: form.control, name: "rooms" });
  const guestFields = useFieldArray({ control: form.control, name: "additionalGuests", keyName: "fieldKey" });
  const firstStay = form.getValues("rooms.0");
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: (values: BookingStayFormValues) => apiRequest(`/bookings/${booking.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        version: booking.version,
        notes: values.notes || null,
        isImportantNote: values.isImportantNote,
        primaryGuest: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email || null,
          phone: values.phone || null,
          ...(values.identityNumber ? {
            identityType: values.identityType,
            identityNumber: values.identityNumber,
          } : {}),
        },
        guests: values.additionalGuests.map((guest) => ({
          id: guest.id,
          firstName: guest.firstName,
          lastName: guest.lastName,
          email: guest.email || null,
          phone: guest.phone || null,
          ...(guest.identityNumber ? { identityType: guest.identityType, identityNumber: guest.identityNumber } : {}),
        })),
        ...(canEditStay ? {
          rooms: values.rooms.map((room) => ({
            roomId: room.roomId,
            checkIn: room.checkIn,
            checkOut: room.checkOut,
            nightlyRateMinor: Math.round(room.nightlyRate * 100).toString(),
          })),
        } : {}),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-operations"] }),
        queryClient.invalidateQueries({ queryKey: ["source-performance"] }),
        booking.folioId ? queryClient.invalidateQueries({ queryKey: ["folio", booking.folioId] }) : Promise.resolve(),
      ]);
      onSaved();
    },
  });
  const cancelSafely = async () => {
    if (isDirty && !await confirm({
      title: "Düzenlemeyi iptal et",
      description: "Rezervasyondaki kaydedilmemiş değişiklikler silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    onCancel();
  };

  return (
    <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="space-y-5">
      <div>
        <h3 className="m-0 text-sm font-semibold text-slate-900">Rezervasyon bilgilerini düzenle</h3>
        <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Misafir ve konaklama bilgilerindeki hataları güvenli biçimde düzeltin.</p>
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Misafir</legend>
        <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} aria-invalid={Boolean(form.formState.errors.firstName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.firstName.message}</span>}</label>
        <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} aria-invalid={Boolean(form.formState.errors.lastName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.lastName.message}</span>}</label>
        <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} aria-invalid={Boolean(form.formState.errors.phone)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.phone && <span className="mt-1 block text-red-600">{form.formState.errors.phone.message}</span>}</label>
        <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" aria-invalid={Boolean(form.formState.errors.email)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.email && <span className="mt-1 block text-red-600">{form.formState.errors.email.message}</span>}</label>
        <div className="text-xs font-medium text-slate-600"><label htmlFor="edit-identity-type">Belge türü</label><Controller control={form.control} name="identityType" render={({ field }) => <Select id="edit-identity-type" name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "national_id", label: "T.C. kimlik" }, { value: "passport", label: "Pasaport" }, { value: "other", label: "Diğer" }]} ariaLabel="Belge türü" className="mt-1.5" />} /></div>
        <IdentityInput key={primaryBookingGuest?.id ?? "primary-identity"} {...form.register("identityNumber")} label="Kimlik / pasaport numarası" hasStoredIdentity={Boolean(primaryBookingGuest?.hasIdentityNumber)} revealPath={primaryBookingGuest ? `/bookings/${booking.id}/guests/${primaryBookingGuest.id}/identity/reveal` : undefined} aria-invalid={Boolean(form.formState.errors.identityNumber)} placeholder="Numara girin" errorMessage={form.formState.errors.identityNumber?.message} />
      </fieldset>

      {guestFields.fields.length > 0 && <fieldset className="space-y-3">
        <legend className="mb-3 text-sm font-semibold text-slate-900">Diğer konaklayanlar</legend>
        {guestFields.fields.map((guestField, index) => {
          const bookingGuest = booking.guests.find((guest) => guest.id === guestField.id);
          return <div key={guestField.fieldKey} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><strong className="text-xs text-slate-700">{index + 2}. konaklayan</strong>{!bookingGuest?.hasIdentityNumber && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Kimlik bilgisi eksik</span>}</div>
            <label className="text-xs font-medium text-slate-600">Ad<input {...form.register(`additionalGuests.${index}.firstName`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
            <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register(`additionalGuests.${index}.lastName`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
            <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register(`additionalGuests.${index}.phone`)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
            <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register(`additionalGuests.${index}.email`)} type="email" className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" /></label>
            <div className="text-xs font-medium text-slate-600"><label htmlFor={`edit-guest-identity-type-${index}`}>Belge türü</label><Controller control={form.control} name={`additionalGuests.${index}.identityType`} render={({ field }) => <Select id={`edit-guest-identity-type-${index}`} name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "national_id", label: "T.C. kimlik" }, { value: "passport", label: "Pasaport" }, { value: "other", label: "Diğer" }]} ariaLabel={`${index + 2}. konaklayan belge türü`} className="mt-1.5" />} /></div>
            <IdentityInput {...form.register(`additionalGuests.${index}.identityNumber`)} label="Kimlik / pasaport numarası" hasStoredIdentity={Boolean(bookingGuest?.hasIdentityNumber)} revealPath={bookingGuest ? `/bookings/${booking.id}/guests/${bookingGuest.id}/identity/reveal` : undefined} placeholder="Check-in öncesi zorunlu" />
          </div>;
        })}
      </fieldset>}

      {canEditStay && <section>
        <div className="mb-3">
          <h3 className="m-0 text-sm font-semibold text-slate-900">Odalar ve konaklama</h3>
          <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">Oda veya tarih değiştiğinde müsaitlik yeniden kontrol edilir ve oda ücreti folyoda düzeltme kaydıyla güncellenir.</p>
        </div>
        <div className="space-y-3">
        {fields.fields.map((field, index) => {
          const errors = form.formState.errors.rooms?.[index];
          return (
            <fieldset key={field.id} className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
              <div className="text-xs font-medium text-slate-600"><label htmlFor={`edit-booking-room-${index}`}>Oda</label><Controller control={form.control} name={`rooms.${index}.roomId`} render={({ field: roomField }) => <Select id={`edit-booking-room-${index}`} name={roomField.name} value={roomField.value} onValueChange={(roomId) => { roomField.onChange(roomId); form.setValue(`rooms.${index}.nightlyRate`, Number(rooms.find((room) => room.id === roomId)?.defaultNightlyRateMinor ?? 0) / 100, { shouldDirty: true, shouldValidate: true }); }} options={rooms.map((room) => ({ value: room.id, label: `${room.name} · ${room.roomTypeName}` }))} ariaLabel={`${index + 1}. oda`} invalid={Boolean(errors?.roomId)} className="mt-1.5" />} />{errors?.roomId && <span className="mt-1 block text-red-600">{errors.roomId.message}</span>}</div>
              <label className="text-xs font-medium text-slate-600">Gecelik fiyat<Controller control={form.control} name={`rooms.${index}.nightlyRate`} render={({ field: rateField }) => <MoneyInput ref={rateField.ref} name={rateField.name} value={rateField.value} currency={booking.currency} aria-invalid={Boolean(errors?.nightlyRate)} className="mt-1.5" onBlur={rateField.onBlur} onValueChange={rateField.onChange} />} />{errors?.nightlyRate && <span className="mt-1 block text-red-600">{errors.nightlyRate.message}</span>}<span className="mt-1 block font-normal leading-4 text-slate-400">Değiştirirseniz yalnızca bu rezervasyonun fiyatı ve folyo düzeltmesi güncellenir.</span></label>
              <div className="text-xs font-medium text-slate-600"><label htmlFor={`edit-check-in-${index}`}>Giriş</label><Controller control={form.control} name={`rooms.${index}.checkIn`} render={({ field: dateField }) => <DatePicker id={`edit-check-in-${index}`} value={dateField.value} onValueChange={dateField.onChange} ariaLabel={`${index + 1}. oda giriş tarihi`} invalid={Boolean(errors?.checkIn)} className="mt-1.5" />} />{errors?.checkIn && <span className="mt-1 block text-red-600">{errors.checkIn.message}</span>}</div>
              <div className="text-xs font-medium text-slate-600"><label htmlFor={`edit-check-out-${index}`}>Çıkış</label><Controller control={form.control} name={`rooms.${index}.checkOut`} render={({ field: dateField }) => <DatePicker id={`edit-check-out-${index}`} value={dateField.value} onValueChange={dateField.onChange} ariaLabel={`${index + 1}. oda çıkış tarihi`} invalid={Boolean(errors?.checkOut)} className="mt-1.5" />} />{errors?.checkOut && <span className="mt-1 block text-red-600">{errors.checkOut.message}</span>}</div>
              {fields.fields.length > 1 && <Button type="button" size="sm" variant="ghost" className="justify-self-start text-red-600" onClick={() => fields.remove(index)}><Trash2 size={14} /> Odayı çıkar</Button>}
            </fieldset>
          );
        })}
        </div>

        <Button type="button" size="sm" variant="ghost" className="mt-3" onClick={() => fields.append({
          roomId: rooms[0]?.id ?? "",
          checkIn: firstStay?.checkIn ?? "",
          checkOut: firstStay?.checkOut ?? "",
          nightlyRate: Number(rooms[0]?.defaultNightlyRateMinor ?? 0) / 100,
        })}><Plus size={14} /> Oda ekle</Button>
      </section>}

      {!canEditStay && <p className="m-0 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">Konaklama başladığı için oda ve tarihler burada değiştirilemez. Misafir bilgileri ve resepsiyon notu düzenlenebilir.</p>}

      <label className="block text-xs font-medium text-slate-600">Resepsiyon notu<textarea {...form.register("notes")} rows={3} aria-invalid={Boolean(form.formState.errors.notes)} className="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.notes && <span className="mt-1 block text-red-600">{form.formState.errors.notes.message}</span>}</label>
      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-orange-100 bg-orange-50/60 px-3 py-2.5 text-xs leading-5 text-orange-950"><input type="checkbox" {...form.register("isImportantNote")} className="mt-0.5 size-4 accent-orange-600" /><span><strong className="block font-semibold">Önemli not</strong>Operasyon ekranında ve rezervasyon listesinde öne çıkar.</span></label>
      {mutation.error && <p className="m-0 text-sm text-red-600">{mutation.error.message}</p>}

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
        <Button type="button" variant="secondary" onClick={cancelSafely}>Vazgeç</Button>
        <Button loading={mutation.isPending}>Değişiklikleri kaydet</Button>
      </div>
    </form>
  );
}
