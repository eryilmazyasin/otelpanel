import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";

import { Button } from "../../components/ui/Button.js";
import type { NoShowDialogProps } from "./NoShowDialog.types.js";

export function NoShowDialog({ booking, open, isPending, errorMessage, onOpenChange, onConfirm }: NoShowDialogProps) {
  const roomNames = booking.rooms.map((room) => room.roomName).join(", ");
  const roomCount = booking.rooms.length;

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Gelmedi olarak işaretle</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">Bu işlem rezervasyonu sonlandırır ve geri alınamaz.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}>
              <X size={18} />
            </Dialog.Close>
          </div>

          <div className="mt-5 flex gap-3 rounded-xl border border-violet-200 bg-violet-50 p-3 text-violet-900">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <p className="m-0 text-sm leading-5">
              {roomCount > 1
                ? `Rezervasyona bağlı ${roomCount} odanın tamamı (${roomNames}) gelmedi olarak işaretlenecek ve müsaitliğe açılacaktır.`
                : `${roomNames} numaralı oda gelmedi olarak işaretlenecek ve müsaitliğe açılacaktır.`}
            </p>
          </div>

          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" variant="danger" onClick={onConfirm} disabled={isPending}>{isPending ? "İşaretleniyor…" : "Gelmedi olarak işaretle"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
