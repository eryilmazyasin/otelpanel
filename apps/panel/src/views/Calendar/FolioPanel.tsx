import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, Plus, Printer, ReceiptText, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "../../components/ui/Button.js";
import { CollapsibleSection } from "../../components/ui/CollapsibleSection.js";
import { ErrorState } from "../../components/ui/ErrorState.js";
import { LoadingState } from "../../components/ui/LoadingState.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import type { MoneyInputValue } from "../../components/ui/MoneyInput.types.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import { useAuthStore } from "../../store/auth.js";
import type { Folio, FolioPanelProps } from "../../types.js";
import type { FolioChargeCategory, FolioEntryMode, FolioMutationInput, FolioPaymentMethod, FolioReversalInput } from "./FolioPanel.types.js";
import { FolioReversalDialog } from "./FolioReversalDialog.js";
import { folioChargeCategoryOptions } from "./folioChargeCategory.js";
import { canReverseFolioEntry } from "./folioEntryActions.js";
import { getFolioEntryAuditLabel } from "./folioEntryPresentation.js";
import { getDefaultFolioPaymentAmount } from "./folioPaymentAmount.js";
import { folioPaymentMethodLabels, folioPaymentMethodOptions } from "./folioPaymentMethod.js";

const formatMoney = (amount: string, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(amount) / 100);

export function FolioPanel({ folioId, bookingId, bookingStatus }: FolioPanelProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const role = useAuthStore((state) => state.session?.role);
  const [amount, setAmount] = useState<MoneyInputValue>("");
  const [description, setDescription] = useState("");
  const [entryMode, setEntryMode] = useState<FolioEntryMode>("payment");
  const [chargeCategory, setChargeCategory] = useState<FolioChargeCategory | "">("");
  const [paymentMethod, setPaymentMethod] = useState<FolioPaymentMethod | "">("");
  const [reversalEntryId, setReversalEntryId] = useState<string | null>(null);
  const folioQuery = useQuery({ queryKey: ["folio", folioId], queryFn: () => apiRequest<Folio>(`/folios/${folioId}`) });
  const mutation = useMutation({
    mutationFn: (input: FolioMutationInput) => apiRequest(`/folios/${folioId}/${input.kind}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input.kind === "charges"
        ? { amountMinor: Math.round(Number(amount) * 100).toString(), description, category: input.category }
        : {
          amountMinor: Math.round(Number(amount) * 100).toString(),
          description: input.kind === "payments" ? description || "Tahsilat" : description,
          method: input.paymentMethod,
        }),
    }),
    onSuccess: async () => {
      setAmount("");
      setDescription("");
      setChargeCategory("");
      setPaymentMethod("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["folio", folioId] }),
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["daily-cash-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-history", bookingId] }),
      ]);
    },
  });
  const reversalMutation = useMutation({
    mutationFn: ({ entryId, reason }: FolioReversalInput) => apiRequest(`/folios/${folioId}/entries/${entryId}/reverse`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ reason }),
    }),
    onSuccess: async () => {
      setReversalEntryId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["folio", folioId] }),
        queryClient.invalidateQueries({ queryKey: ["bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["open-balances"] }),
        queryClient.invalidateQueries({ queryKey: ["booking-history", bookingId] }),
      ]);
    },
  });
  const folio = folioQuery.data;
  const canManageFinances = role === "owner" || role === "manager";
  const canAddCharges = bookingStatus === "confirmed" || bookingStatus === "checked_in";
  const activeEntryMode = !canAddCharges && entryMode === "charge"
    ? "payment"
    : !canManageFinances && entryMode === "refund" ? "payment" : entryMode;
  const folioBalanceMinor = folio?.balanceMinor;

  useEffect(() => {
    if (activeEntryMode !== "payment" || folioBalanceMinor === undefined) return;
    setAmount(getDefaultFolioPaymentAmount(folioBalanceMinor));
  }, [activeEntryMode, folioBalanceMinor]);

  if (folioQuery.isLoading) return <LoadingState embedded className="min-h-32 p-4" label="Folyo yükleniyor…" />;
  if (folioQuery.error) return <ErrorState message={folioQuery.error.message} onAction={() => { void folioQuery.refetch(); }} />;
  if (!folio) return <ErrorState message="Folyo görüntülenemedi." onAction={() => { void folioQuery.refetch(); }} />;
  const amountMinor = BigInt(Math.round(Number(amount || 0) * 100));
  const refundExceedsAvailable = amountMinor > BigInt(folio.refundableMinor);
  const reversalEntry = folio.entries.find((entry) => entry.id === reversalEntryId) ?? null;

  const submitRefund = async () => {
    if (!paymentMethod || !description || !amount || refundExceedsAvailable) return;
    const confirmed = await confirm({
      title: "İadeyi onayla",
      description: `${formatMoney(amountMinor.toString(), folio.currency)} tutarındaki iade ${folioPaymentMethodLabels[paymentMethod]} yöntemiyle kaydedilecektir.`,
      confirmLabel: "İade yap",
      variant: "danger",
    });
    if (confirmed) mutation.mutate({ kind: "refunds", paymentMethod });
  };

  return (
    <section className="mt-6 border-t border-slate-200 pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold text-slate-900">Folyo</h3>
        <div className="flex items-center gap-2">
          <Link to={`/folios/${folioId}/statement`} target="_blank" rel="noreferrer" className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:h-8 lg:px-2.5"><Printer size={14} />Hesap dökümü</Link>
          <span className="text-lg font-semibold text-slate-900">{formatMoney(folio.balanceMinor, folio.currency)}</span>
        </div>
      </div>
      {!folio.isClosed && bookingStatus === "checked_out" && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">Konaklama tamamlandı. Folyo, bakiye sıfırlanana kadar tahsilat veya ödeme iadesi işlemlerine açık kalacaktır.</p>}
      {!folio.isClosed && bookingStatus !== "cancelled" && (
        <div className="grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
          <div className={cn(
            "grid gap-1 rounded-lg border border-slate-200 bg-white p-1 sm:col-span-2",
            canAddCharges ? canManageFinances ? "grid-cols-3" : "grid-cols-2" : canManageFinances ? "grid-cols-2" : "grid-cols-1",
          )} aria-label="Folyo hareket türü">
            <button type="button" aria-pressed={activeEntryMode === "payment"} disabled={mutation.isPending} onClick={() => { setEntryMode("payment"); setAmount(getDefaultFolioPaymentAmount(folio.balanceMinor)); }} className={cn("focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition lg:h-9", activeEntryMode === "payment" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}><CreditCard size={15} /> Tahsilat al</button>
            {canAddCharges && <button type="button" aria-pressed={activeEntryMode === "charge"} disabled={mutation.isPending} onClick={() => { setEntryMode("charge"); setAmount(""); }} className={cn("focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition lg:h-9", activeEntryMode === "charge" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}><ReceiptText size={15} /> Ekstra ekle</button>}
            {canManageFinances && <button type="button" aria-pressed={activeEntryMode === "refund"} disabled={mutation.isPending} onClick={() => { setEntryMode("refund"); setAmount(""); }} className={cn("focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition lg:h-9", activeEntryMode === "refund" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}><Undo2 size={15} /> İade yap</button>}
          </div>
          <MoneyInput value={amount} onValueChange={setAmount} currency={folio.currency} aria-label="Tutar" placeholder="0,00" />
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={activeEntryMode === "charge" ? "Ekstra açıklaması" : activeEntryMode === "refund" ? "İade açıklaması" : "Açıklama (isteğe bağlı)"} className="focus-ring h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
          {activeEntryMode === "charge" ? <>
            <Select value={chargeCategory} onValueChange={(value) => setChargeCategory(value as FolioChargeCategory)} options={folioChargeCategoryOptions} placeholder="Ekstra kategorisi seçin" ariaLabel="Ekstra kategorisi" />
            <Button variant="secondary" disabled={!amount || !description || !chargeCategory || mutation.isPending} onClick={() => { if (chargeCategory) mutation.mutate({ kind: "charges", category: chargeCategory }); }}><Plus size={15} /> Ekstra ekle</Button>
          </> : <>
            <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as FolioPaymentMethod)} options={folioPaymentMethodOptions} placeholder={activeEntryMode === "refund" ? "İade yöntemi seçin" : "Ödeme yöntemi seçin"} ariaLabel={activeEntryMode === "refund" ? "İade yöntemi" : "Ödeme yöntemi"} />
            {activeEntryMode === "payment"
              ? <Button disabled={!amount || !paymentMethod || mutation.isPending} onClick={() => { if (paymentMethod) mutation.mutate({ kind: "payments", paymentMethod }); }}><CreditCard size={15} /> Tahsilat al</Button>
              : <Button variant="danger" disabled={!amount || !description || !paymentMethod || refundExceedsAvailable || mutation.isPending} onClick={submitRefund}><Undo2 size={15} /> İade yap</Button>}
          </>}
          {activeEntryMode === "refund" && <div className="sm:col-span-2">
            <p className="m-0 text-xs text-slate-500">İade edilebilir tutar: <strong className="text-slate-700">{formatMoney(folio.refundableMinor, folio.currency)}</strong></p>
            {amount && refundExceedsAvailable && <p className="mb-0 mt-1 text-xs text-red-600">İade tutarı kalan iade edilebilir tutarı aşamaz.</p>}
          </div>}
        </div>
      )}
      {mutation.error && <p className="mt-2 text-xs text-red-600">{mutation.error.message}</p>}
      <CollapsibleSection
        title="Folyo hareketleri"
        summary={`${folio.entries.length} hareket`}
        className={cn(!folio.isClosed && bookingStatus !== "cancelled" && "mt-4")}
        contentClassName="p-0"
      >
        {folio.entries.length === 0 ? <p className="m-0 px-3 py-5 text-center text-xs text-slate-500">Henüz folyo hareketi bulunmuyor.</p> : <div className="divide-y divide-slate-100 bg-white">
          {folio.entries.map((entry) => {
            const auditLabel = getFolioEntryAuditLabel(entry, folio.entries, folio.timezone);
            return <div key={entry.id} className="flex min-h-16 items-center gap-3 px-3 py-3">
              <span className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500">{entry.type === "payment" ? <CreditCard size={14} /> : <Banknote size={14} />}</span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm text-slate-700">{entry.description}</span>
                  {entry.isReversed && <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">İptal edildi</span>}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-400" title={auditLabel}>{auditLabel}</span>
              </span>
              <span className="flex shrink-0 items-center justify-end gap-1">
                {canReverseFolioEntry(entry, canManageFinances, folio.isClosed) && <Button size="sm" variant="ghost" className="size-10 shrink-0 p-0 lg:size-8" aria-label={`${entry.description} ekstra ücretini iptal et`} title="Ekstra ücreti iptal et" onClick={() => { reversalMutation.reset(); setReversalEntryId(entry.id); }}><Undo2 size={14} /></Button>}
                <span className="text-right text-sm font-medium tabular-nums text-slate-800">{entry.type === "payment" || entry.type === "discount" || entry.type === "reversal" ? "−" : "+"}{formatMoney(entry.amountMinor, folio.currency)}</span>
              </span>
            </div>;
          })}
        </div>}
      </CollapsibleSection>
      <FolioReversalDialog
        entry={reversalEntry}
        currency={folio.currency}
        open={Boolean(reversalEntry)}
        isPending={reversalMutation.isPending}
        errorMessage={reversalMutation.error?.message}
        onOpenChange={(nextOpen) => { if (!nextOpen) { reversalMutation.reset(); setReversalEntryId(null); } }}
        onConfirm={(reason) => { if (reversalEntry) reversalMutation.mutate({ entryId: reversalEntry.id, reason }); }}
      />
    </section>
  );
}
