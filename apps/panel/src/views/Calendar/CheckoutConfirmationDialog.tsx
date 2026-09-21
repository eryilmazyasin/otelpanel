import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";

import { Button } from "../../components/ui/Button.js";
import type { CheckoutConfirmationDialogProps } from "./CheckoutConfirmationDialog.types.js";

export function CheckoutConfirmationDialog({ action, guestName, confirmationCode, roomNames, isEarlyCheckout, folioSummary, open, isPending, errorMessage, onOpenChange, onConfirm }: CheckoutConfirmationDialogProps) {
  const isCheckIn = action === "check-in";
  const hasBalanceWarning = folioSummary?.kind === "due" || folioSummary?.kind === "credit";
  const title = isCheckIn ? "Check-in onayı" : isEarlyCheckout && hasBalanceWarning
    ? "Erken check-out ve folyo bakiyesi"
    : isEarlyCheckout ? "Erken check-out" : hasBalanceWarning ? "Bakiye ile check-out" : "Check-out onayı";

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !isPending && onOpenChange(nextOpen)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/35 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-slate-900">{title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm leading-5 text-slate-500">{guestName} rezervasyonu için {isCheckIn ? "check-in" : "check-out"} onayı gerekiyor.</Dialog.Description>
            </div>
            <Dialog.Close className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100" aria-label="Kapat" disabled={isPending}><X size={18} /></Dialog.Close>
          </div>

          <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
            <div className="space-y-3 text-sm leading-5">
              <p className="m-0"><strong className="block">{confirmationCode} · Oda {roomNames.join(", ") || "atanmadı"}</strong>{isCheckIn ? "Konaklama başlayacak." : "Konaklama tamamlanacak; oda kirli durumuna geçirilecektir."}</p>
              {!isCheckIn && isEarlyCheckout && <p className="m-0"><strong className="block">Planlanan çıkış tarihi henüz gelmedi.</strong>Erken check-out yapılacaktır.</p>}
              {!isCheckIn && hasBalanceWarning && <p className="m-0"><strong className="block">{folioSummary.label}</strong>Folyo {folioSummary.kind === "due" ? "sonradan tahsilat alınabilmesi" : "ödeme iadesi yapılabilmesi"} için açık kalacaktır. Bakiye check-out işlemine engel değildir.</p>}
            </div>
          </div>

          {errorMessage && <p className="mb-0 mt-4 text-sm text-red-600">{errorMessage}</p>}
          <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isPending}>Vazgeç</Button>
            <Button type="button" onClick={onConfirm} loading={isPending}>{isCheckIn ? "Check-in yap" : "Check-out yap"}</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
