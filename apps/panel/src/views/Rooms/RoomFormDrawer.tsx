import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { Drawer } from "../../components/ui/Drawer.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { RoomFormDrawerProps, RoomFormValues } from "./Rooms.types.js";
import { roomFormSchema } from "./roomForms.js";

export function RoomFormDrawer({ room, roomTypes, open, onOpenChange }: RoomFormDrawerProps) {
  const propertyId = useAuthStore((state) => state.session?.property.id);
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: { name: "", floor: "", roomTypeId: "" },
  });
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    if (!open) return;
    form.reset(room ? {
      name: room.name,
      floor: room.floor ?? "",
      roomTypeId: room.roomTypeId,
    } : { name: "", floor: "", roomTypeId: roomTypes[0]?.id ?? "" });
  }, [form, open, room, roomTypes]);

  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !await confirm({
      title: "Oda düzenlemesinden çık",
      description: "Kaydedilmemiş oda değişiklikleri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    onOpenChange(nextOpen);
  };

  const mutation = useMutation({
    mutationFn: (values: RoomFormValues) => apiRequest(room ? `/rooms/${room.id}` : "/rooms", {
      method: room ? "PATCH" : "POST",
      body: JSON.stringify(room
        ? { ...values, floor: values.floor || null }
        : { ...values, floor: values.floor || undefined, propertyId }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] });
      form.reset();
      onOpenChange(false);
    },
  });

  return (
    <Drawer
      title={room ? `${room.name} odasını düzenle` : "Yeni oda"}
      description="Odayı takvimde görünecek adı ve fiziksel konumuyla tanımlayın."
      open={open}
      onOpenChange={closeSafely}
    >
      <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="flex flex-col gap-6">
        <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">
          Oda adı veya numarası
          <input {...form.register("name")} autoFocus className="focus-ring h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" placeholder="Örn. 101 veya Bahçe Suite" />
          {form.formState.errors.name && <span className="block text-xs text-red-600">{form.formState.errors.name.message}</span>}
        </label>
        <div className="flex flex-col gap-2 text-xs font-medium text-slate-600">
          <label htmlFor="room-type">Oda tipi</label>
          <Controller control={form.control} name="roomTypeId" render={({ field }) => (
            <Select id="room-type" name={field.name} value={field.value} onValueChange={field.onChange} options={roomTypes.map((roomType) => ({ value: roomType.id, label: roomType.name }))} ariaLabel="Oda tipi" invalid={Boolean(form.formState.errors.roomTypeId)} />
          )} />
          {form.formState.errors.roomTypeId && <span className="block text-xs text-red-600">{form.formState.errors.roomTypeId.message}</span>}
        </div>
        <label className="flex flex-col gap-2 text-xs font-medium text-slate-600">
          <span>Kat <span className="font-normal text-slate-400">(isteğe bağlı)</span></span>
          <input {...form.register("floor")} className="focus-ring h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" placeholder="Örn. 1, Zemin veya Bahçe" />
        </label>
        {mutation.error && <p className="text-sm text-red-600">{mutation.error.message}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
          <Button type="button" variant="secondary" onClick={() => closeSafely(false)}>Vazgeç</Button>
          <Button disabled={mutation.isPending || roomTypes.length === 0}>{mutation.isPending ? "Kaydediliyor…" : "Kaydet"}</Button>
        </div>
      </form>
    </Drawer>
  );
}
