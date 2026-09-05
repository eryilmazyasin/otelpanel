import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { RoomTypeFormDrawerProps, RoomTypeFormValues } from "./Rooms.types.js";
import { roomTypeFormSchema } from "./roomForms.js";

export function RoomTypeFormDrawer({ roomType, open, onOpenChange }: RoomTypeFormDrawerProps) {
  const propertyId = useAuthStore((state) => state.session?.property.id);
  const queryClient = useQueryClient();
  const form = useForm<RoomTypeFormValues>({
    resolver: zodResolver(roomTypeFormSchema),
    defaultValues: { name: "", capacityAdults: 2, capacityChildren: 0 },
  });
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    if (!open) return;
    form.reset(roomType ? {
      name: roomType.name,
      capacityAdults: roomType.capacityAdults,
      capacityChildren: roomType.capacityChildren,
    } : { name: "", capacityAdults: 2, capacityChildren: 0 });
  }, [form, open, roomType]);

  const closeSafely = (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !window.confirm("Kaydedilmemiş değişiklikler silinsin mi?")) return;
    onOpenChange(nextOpen);
  };

  const mutation = useMutation({
    mutationFn: (values: RoomTypeFormValues) => apiRequest(roomType ? `/room-types/${roomType.id}` : "/room-types", {
      method: roomType ? "PATCH" : "POST",
      body: JSON.stringify(roomType ? values : { ...values, propertyId }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["room-types", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] }),
      ]);
      form.reset();
      onOpenChange(false);
    },
  });

  return (
    <Drawer
      title={roomType ? "Oda tipini düzenle" : "Yeni oda tipi"}
      description="Kapasite bilgileri rezervasyon sırasında doğru oda seçimine yardımcı olur."
      open={open}
      onOpenChange={closeSafely}
    >
      <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="flex flex-col gap-6">
        <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">
          Oda tipi adı
          <input {...form.register("name")} autoFocus className="focus-ring h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" placeholder="Örn. Standart Deniz Manzaralı" />
          {form.formState.errors.name && <span className="block text-xs text-red-600">{form.formState.errors.name.message}</span>}
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">
            Yetişkin kapasitesi
            <input {...form.register("capacityAdults", { valueAsNumber: true })} type="number" min="1" max="20" className="focus-ring h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">
            Çocuk kapasitesi
            <input {...form.register("capacityChildren", { valueAsNumber: true })} type="number" min="0" max="20" className="focus-ring h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" />
          </label>
        </div>
        {mutation.error && <p className="text-sm text-red-600">{mutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
          <Button type="button" variant="secondary" onClick={() => closeSafely(false)}>Vazgeç</Button>
          <Button disabled={mutation.isPending}>{mutation.isPending ? "Kaydediliyor…" : "Kaydet"}</Button>
        </div>
      </form>
    </Drawer>
  );
}
