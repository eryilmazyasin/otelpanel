import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";

import type { CancellationReason, FolioDisposition } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { Select } from "../../components/ui/Select.js";
import type { CancellationDialogProps } from "./CancellationDialog.types.js";
import { cancellationReasonOptions } from "./cancellationReason.js";

export function CancellationDialog({ booking, open, isPending, errorMessage, onOpenChange, onConfirm }: CancellationDialogProps) {
  const [cancellationReason, setCancellationReason] = useState<CancellationReason | "">("");
  const [cancellationNote, setCancellationNote] = useState("");
  const [folioDisposition, setFolioDisposition] = useState<FolioDisposition | "">("");

  useEffect(() => {
    if (open) return;
    setCancellationReason("");
    setCancellationNote("");
    setFolioDisposition("");
  }, [open]);

  const roomNames = booking.rooms.map((room) => room.roomName).join(", ");
  const roomCount = booking.rooms.length;

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Rezervasyonu iptal et</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">İptal nedeni rezervasyon geçmişinde saklanacaktır.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}>
              <X size={18} />
            </Dialog.Close>
          </div>

          <div className="mt-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-red-900">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <p className="m-0 text-sm leading-5">
              {roomCount > 1
                ? `Bu işlem rezervasyona bağlı ${roomCount} odanın tamamını (${roomNames}) iptal edecek ve odaları müsaitliğe açacaktır.`
                : `Bu işlem ${roomNames} numaralı odayı iptal edecek ve müsaitliğe açacaktır.`}
            </p>
          </div>

          <form className="mt-5 space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (!cancellationReason || !folioDisposition) return;
            onConfirm({
              cancellationReason,
              folioDisposition,
              ...(cancellationNote.trim() ? { cancellationNote: cancellationNote.trim() } : {}),
            });
          }}>
            <div className="text-xs font-medium text-slate-600">
              <label htmlFor="cancellation-reason">İptal nedeni</label>
              <Select
                id="cancellation-reason"
                value={cancellationReason}
                onValueChange={(value) => setCancellationReason(value as CancellationReason)}
                options={cancellationReasonOptions}
                placeholder="Neden seçin"
                ariaLabel="İptal nedeni"
                className="mt-1.5"
              />
            </div>
            <label className="block text-xs font-medium text-slate-600">
              Açıklama <span className="font-normal text-slate-400">(isteğe bağlı)</span>
              <textarea
                value={cancellationNote}
                onChange={(event) => setCancellationNote(event.target.value)}
                maxLength={500}
                rows={3}
                className="focus-ring mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
                placeholder="İptalle ilgili kısa bir not ekleyin"
              />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-slate-600">Oda ücretleri</legend>
              <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50">
                <input type="radio" name="cancellation-folio-disposition" value="reverse_room_charges" checked={folioDisposition === "reverse_room_charges"} onChange={() => setFolioDisposition("reverse_room_charges")} className="mt-0.5" />
                <span><strong className="block font-medium text-slate-800">Oda ücretlerini kaldır</strong><span className="mt-0.5 block text-xs text-slate-500">Aktif oda ücretleri silinmeden, iptal kaydıyla dengelenir.</span></span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50">
                <input type="radio" name="cancellation-folio-disposition" value="keep_room_charges" checked={folioDisposition === "keep_room_charges"} onChange={() => setFolioDisposition("keep_room_charges")} className="mt-0.5" />
                <span><strong className="block font-medium text-slate-800">Oda ücretlerini koru</strong><span className="mt-0.5 block text-xs text-slate-500">Mevcut oda ücretleri folyoda bırakılır.</span></span>
              </label>
            </fieldset>
            {errorMessage && <p className="m-0 text-sm text-red-600">{errorMessage}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
              <Button type="submit" variant="danger" loading={isPending} disabled={!cancellationReason || !folioDisposition}>Rezervasyonu iptal et</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
