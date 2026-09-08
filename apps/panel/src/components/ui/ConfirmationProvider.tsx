import * as Dialog from "@radix-ui/react-dialog";
import { CircleAlert, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "./Button.js";
import { ConfirmationContext } from "./ConfirmationContext.js";
import type { ConfirmationOptions, ConfirmationProviderProps, PendingConfirmation } from "./ConfirmationProvider.types.js";

export function ConfirmationProvider({ children }: ConfirmationProviderProps) {
  const pendingRef = useRef<PendingConfirmation | null>(null);
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const settle = useCallback((confirmed: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    setActionError(null);
    setIsSubmitting(false);
    current?.resolve(confirmed);
  }, []);

  const confirm = useCallback((options: ConfirmationOptions) => new Promise<boolean>((resolve) => {
    // Aynı anda ikinci bir istek oluşursa önceki çağrıyı beklemede bırakmadan güvenli şekilde kapat.
    pendingRef.current?.resolve(false);
    const nextPending = { ...options, resolve };
    pendingRef.current = nextPending;
    setPending(nextPending);
    setActionError(null);
    setIsSubmitting(false);
  }), []);

  const handleConfirm = useCallback(async () => {
    const current = pendingRef.current;
    if (!current) return;
    if (!current.onConfirm) {
      settle(true);
      return;
    }

    setActionError(null);
    setIsSubmitting(true);
    try {
      await current.onConfirm();
      settle(true);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
      setIsSubmitting(false);
    }
  }, [settle]);

  useEffect(() => () => pendingRef.current?.resolve(false), []);
  const contextValue = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmationContext.Provider value={contextValue}>
      {children}
      <Dialog.Root open={Boolean(pending)} onOpenChange={(open) => { if (!open && !isSubmitting) settle(false); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/35 backdrop-blur-[1px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[90] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Dialog.Title className="text-lg font-semibold text-slate-900">{pending?.title}</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm leading-6 text-slate-500">{pending?.description}</Dialog.Description>
              </div>
              <Dialog.Close disabled={isSubmitting} className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50" aria-label="Kapat"><X size={18} /></Dialog.Close>
            </div>
            <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
              <CircleAlert size={18} className="mt-0.5 shrink-0" />
              <p className="m-0 text-sm leading-5">Bu işlem onayınızdan sonra uygulanacaktır.</p>
            </div>
            {actionError && (
              <div role="alert" className="mt-3 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-red-900">
                <CircleAlert size={18} className="mt-0.5 shrink-0" />
                <p className="m-0 text-sm leading-5">{actionError}</p>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => settle(false)}>{pending?.cancelLabel ?? "Vazgeç"}</Button>
              <Button type="button" variant={pending?.variant ?? "primary"} disabled={isSubmitting} onClick={handleConfirm}>{isSubmitting ? "İşleniyor..." : pending?.confirmLabel ?? "Onayla"}</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ConfirmationContext.Provider>
  );
}
