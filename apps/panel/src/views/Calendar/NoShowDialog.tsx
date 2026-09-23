import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { FolioDisposition } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import type { NoShowDialogProps } from "./NoShowDialog.types.js";

export function NoShowDialog({ roomNames, open, isPending, errorMessage, onOpenChange, onConfirm }: NoShowDialogProps) {
  const [folioDisposition, setFolioDisposition] = useState<FolioDisposition | "">("");
  const roomNameList = roomNames.join(", ");
  const roomCount = roomNames.length;

  useEffect(() => {
    if (!open) setFolioDisposition("");
  }, [open]);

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
                ? `Rezervasyona bağlı ${roomCount} odanın tamamı (${roomNameList}) gelmedi olarak işaretlenecek ve müsaitliğe açılacaktır.`
                : `${roomNameList} numaralı oda gelmedi olarak işaretlenecek ve müsaitliğe açılacaktır.`}
            </p>
          </div>

          <fieldset className="mt-5 space-y-2">
            <legend className="text-xs font-medium text-slate-600">Oda ücretleri</legend>
            <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50">
              <input type="radio" name="no-show-folio-disposition" value="reverse_room_charges" checked={folioDisposition === "reverse_room_charges"} onChange={() => setFolioDisposition("reverse_room_charges")} className="mt-0.5" />
              <span><strong className="block font-medium text-slate-800">Oda ücretlerini kaldır</strong><span className="mt-0.5 block text-xs text-slate-500">Aktif oda ücretleri silinmeden, iptal kaydıyla dengelenir.</span></span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50">
              <input type="radio" name="no-show-folio-disposition" value="keep_room_charges" checked={folioDisposition === "keep_room_charges"} onChange={() => setFolioDisposition("keep_room_charges")} className="mt-0.5" />
              <span><strong className="block font-medium text-slate-800">Oda ücretlerini koru</strong><span className="mt-0.5 block text-xs text-slate-500">Mevcut oda ücretleri folyoda bırakılır.</span></span>
            </label>
          </fieldset>
          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" variant="danger" onClick={() => { if (folioDisposition) onConfirm({ folioDisposition }); }} loading={isPending} disabled={!folioDisposition}>Gelmedi olarak işaretle</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
