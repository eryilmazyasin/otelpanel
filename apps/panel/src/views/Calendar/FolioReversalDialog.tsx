import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "../../components/ui/Button.js";
import type { FolioReversalDialogProps } from "./FolioReversalDialog.types.js";

const formatMoney = (amount: string, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(amount) / 100);

export function FolioReversalDialog({ entry, currency, open, isPending, errorMessage, onOpenChange, onConfirm }: FolioReversalDialogProps) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [entry?.id, open]);

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">Ekstra ücreti iptal et</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">Yanlış eklenen ücret bakiyeden düşülecek, işlem geçmişinde korunacaktır.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}><X size={18} /></Dialog.Close>
          </div>

          {entry && <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <p className="m-0 text-sm leading-5"><strong className="block">{entry.description} · {formatMoney(entry.amountMinor, currency)}</strong>Bu ücret folyo bakiyesinden tamamen düşülecek ve “İptal edildi” olarak görünmeye devam edecektir.</p>
          </div>}

          <label className="mt-5 block text-xs font-medium text-slate-600">
            İptal nedeni
            <textarea autoFocus value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} placeholder="Ücretin neden iptal edildiğini yazın" className="focus-ring mt-1.5 min-h-24 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
            <span className="mt-1 block text-right text-[11px] text-slate-400">{reason.length}/200</span>
          </label>

          {errorMessage && <p className="mb-0 mt-3 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" variant="danger" onClick={() => onConfirm(reason.trim())} disabled={reason.trim().length < 3 || isPending}>{isPending ? "İptal ediliyor…" : "Ücreti iptal et"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
