import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { SeasonalRateFormDrawerProps, SeasonalRateFormValues } from "./Rooms.types.js";

const emptyValues: SeasonalRateFormValues = {
  roomTypeId: "",
  name: "",
  startsOn: "",
  endsOn: "",
  weekdayNightlyRate: 0,
  weekendNightlyRate: 0,
};

export function SeasonalRateFormDrawer({ seasonalRate, roomTypes, open, onOpenChange }: SeasonalRateFormDrawerProps) {
  const property = useAuthStore((state) => state.session?.property);
  const propertyId = property?.id;
  const queryClient = useQueryClient();
  const form = useForm<SeasonalRateFormValues>({ defaultValues: emptyValues });

  useEffect(() => {
    if (!open) return;
    form.reset(seasonalRate ? {
      roomTypeId: seasonalRate.roomTypeId,
      name: seasonalRate.name,
      startsOn: seasonalRate.startsOn,
      endsOn: seasonalRate.endsOn,
      weekdayNightlyRate: Number(seasonalRate.weekdayNightlyRateMinor) / 100,
      weekendNightlyRate: Number(seasonalRate.weekendNightlyRateMinor) / 100,
    } : { ...emptyValues, roomTypeId: roomTypes[0]?.id ?? "" });
  }, [form, open, roomTypes, seasonalRate]);

  const mutation = useMutation({
    mutationFn: (values: SeasonalRateFormValues) => apiRequest(seasonalRate ? `/seasonal-rates/${seasonalRate.id}` : "/seasonal-rates", {
      method: seasonalRate ? "PATCH" : "POST",
      body: JSON.stringify({
        ...(!seasonalRate ? { propertyId, roomTypeId: values.roomTypeId } : {}),
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        weekdayNightlyRateMinor: Math.round(values.weekdayNightlyRate * 100).toString(),
        weekendNightlyRateMinor: Math.round(values.weekendNightlyRate * 100).toString(),
      }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["seasonal-rates", propertyId] });
      onOpenChange(false);
    },
  });

  const submit = form.handleSubmit((values) => {
    if (!values.roomTypeId || !values.name.trim() || !values.startsOn || !values.endsOn || values.endsOn <= values.startsOn) return;
    mutation.mutate(values);
  });

  return <Drawer title={seasonalRate ? "Sezon fiyatını düzenle" : "Yeni sezon fiyatı"} description="Tarih aralığı bitiş günü dahil değildir. Cuma ve Cumartesi geceleri hafta sonu fiyatı kullanılır." open={open} onOpenChange={onOpenChange}>
    <form onSubmit={submit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">Oda tipi
        <Controller control={form.control} name="roomTypeId" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={roomTypes.map((roomType) => ({ value: roomType.id, label: roomType.name }))} ariaLabel="Oda tipi" disabled={Boolean(seasonalRate)} />} />
      </label>
      <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">Sezon adı<input {...form.register("name")} className="focus-ring h-10 rounded-lg border border-slate-300 px-3 text-sm" placeholder="Örn. Yaz sezonu" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600">Başlangıç<Controller control={form.control} name="startsOn" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} ariaLabel="Sezon başlangıcı" className="mt-1.5" />} /></label>
        <label className="text-xs font-medium text-slate-600">Bitiş (hariç)<Controller control={form.control} name="endsOn" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} ariaLabel="Sezon bitişi" className="mt-1.5" />} /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600">Hafta içi gecelik fiyat<Controller control={form.control} name="weekdayNightlyRate" render={({ field }) => <MoneyInput ref={field.ref} name={field.name} value={field.value} currency={property?.currency ?? "TRY"} onBlur={field.onBlur} onValueChange={field.onChange} className="mt-1.5" />} /></label>
        <label className="text-xs font-medium text-slate-600">Cuma/Cumartesi gecelik fiyat<Controller control={form.control} name="weekendNightlyRate" render={({ field }) => <MoneyInput ref={field.ref} name={field.name} value={field.value} currency={property?.currency ?? "TRY"} onBlur={field.onBlur} onValueChange={field.onChange} className="mt-1.5" />} /></label>
      </div>
      {mutation.error && <p className="m-0 text-sm text-red-600">{mutation.error.message}</p>}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-5"><Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Vazgeç</Button><Button loading={mutation.isPending}>Kaydet</Button></div>
    </form>
  </Drawer>;
}
