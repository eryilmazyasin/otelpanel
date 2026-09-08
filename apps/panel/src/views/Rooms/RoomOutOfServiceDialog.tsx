import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { CalendarOff, CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { CreateRoomOutOfServiceInput, RoomOutOfService } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { DatePicker } from "../../components/ui/DatePicker.js";
import { apiRequest } from "../../lib/api.js";
import { useAuthStore } from "../../store/auth.js";
import type { RoomOutOfServiceDialogProps } from "./RoomOutOfServiceDialog.types.js";

const nextDate = (date: string) => date ? format(addDays(new Date(`${date}T12:00:00`), 1), "yyyy-MM-dd") : "";

export function RoomOutOfServiceDialog({ room, businessDate, open, onOpenChange }: RoomOutOfServiceDialogProps) {
  const propertyId = useAuthStore((state) => state.session?.property.id);
  const queryClient = useQueryClient();
  const [startsOn, setStartsOn] = useState(businessDate);
  const [endsOn, setEndsOn] = useState(nextDate(businessDate));
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: (input: CreateRoomOutOfServiceInput) => apiRequest<RoomOutOfService>(`/rooms/${room?.id}/out-of-service`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["room-out-of-service", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["rooms", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["room-move-availability", propertyId] }),
      ]);
      onOpenChange(false);
    },
  });

  useEffect(() => {
    if (!open) return;
    setStartsOn(businessDate);
    setEndsOn(nextDate(businessDate));
    setReason("");
    mutation.reset();
  }, [businessDate, open]);

  const changeStart = (value: string) => {
    setStartsOn(value);
    if (endsOn <= value) setEndsOn(nextDate(value));
  };
  const submit = () => {
    if (!room || !reason.trim() || endsOn <= startsOn) return;
    mutation.mutate({ startsOn, endsOn, reason: reason.trim() });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !mutation.isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Odayı satış dışı bırak</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">{room ? `Oda ${room.name} için rezervasyona kapalı tarih aralığını belirleyin.` : "Rezervasyona kapalı tarih aralığını belirleyin."}</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={mutation.isPending}><X size={18} /></Dialog.Close>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="out-of-service-start" className="text-xs font-medium text-slate-600">Başlangıç tarihi</label><DatePicker id="out-of-service-start" value={startsOn} minDate={businessDate} onValueChange={changeStart} ariaLabel="Satış dışı başlangıç tarihi" className="mt-1.5" /></div>
            <div><label htmlFor="out-of-service-end" className="text-xs font-medium text-slate-600">Bitiş tarihi</label><DatePicker id="out-of-service-end" value={endsOn} minDate={nextDate(startsOn)} onValueChange={setEndsOn} ariaLabel="Satış dışı bitiş tarihi" className="mt-1.5" /></div>
            <label className="sm:col-span-2 text-xs font-medium text-slate-600" htmlFor="out-of-service-reason">Neden
              <textarea id="out-of-service-reason" value={reason} onChange={(event) => { setReason(event.target.value); mutation.reset(); }} maxLength={250} rows={3} disabled={mutation.isPending} placeholder="Örn. klima bakımı veya teknik arıza" className="focus-ring mt-1.5 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-700 placeholder:text-slate-400 disabled:bg-slate-50" />
              <span className="mt-1 block text-right font-normal text-slate-400">{reason.length}/250</span>
            </label>
          </div>

          <div className="mt-3 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950"><CalendarOff size={18} className="mt-0.5 shrink-0" /><p className="m-0 text-sm leading-5">Oda başlangıç günü satışa kapanır. Bitiş günü yeniden rezervasyon için kullanılabilir.</p></div>
          {mutation.error && <p className="mb-0 mt-4 flex items-start gap-2 text-sm text-red-600"><CircleAlert size={16} className="mt-0.5 shrink-0" />{mutation.error.message}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Vazgeç</Button>
            <Button type="button" onClick={submit} disabled={mutation.isPending || !room || !reason.trim() || endsOn <= startsOn}>{mutation.isPending ? "Kaydediliyor…" : "Satış dışı bırak"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
