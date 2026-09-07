import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, Plus, ReceiptText } from "lucide-react";
import { useState } from "react";

import { Button } from "../../components/ui/Button.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import type { MoneyInputValue } from "../../components/ui/MoneyInput.types.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import { cn } from "../../lib/cn.js";
import type { Folio, FolioPanelProps } from "../../types.js";
import type { FolioChargeCategory, FolioEntryMode, FolioMutationInput, FolioPaymentMethod } from "./FolioPanel.types.js";
import { folioChargeCategoryLabels, folioChargeCategoryOptions } from "./folioChargeCategory.js";
import { folioPaymentMethodLabels, folioPaymentMethodOptions } from "./folioPaymentMethod.js";

const formatMoney = (amount: string, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(amount) / 100);

export function FolioPanel({ folioId, bookingStatus }: FolioPanelProps) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState<MoneyInputValue>("");
  const [description, setDescription] = useState("");
  const [entryMode, setEntryMode] = useState<FolioEntryMode>("charge");
  const [chargeCategory, setChargeCategory] = useState<FolioChargeCategory | "">("");
  const [paymentMethod, setPaymentMethod] = useState<FolioPaymentMethod | "">("");
  const folioQuery = useQuery({ queryKey: ["folio", folioId], queryFn: () => apiRequest<Folio>(`/folios/${folioId}`) });
  const mutation = useMutation({
    mutationFn: (input: FolioMutationInput) => apiRequest(`/folios/${folioId}/${input.kind}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(input.kind === "charges"
        ? { amountMinor: Math.round(Number(amount) * 100).toString(), description, category: input.category }
        : { amountMinor: Math.round(Number(amount) * 100).toString(), description: description || "Tahsilat", method: input.paymentMethod }),
    }),
    onSuccess: async () => {
      setAmount("");
      setDescription("");
      setChargeCategory("");
      setPaymentMethod("");
      await queryClient.invalidateQueries({ queryKey: ["folio", folioId] });
    },
  });
  const folio = folioQuery.data;

  if (folioQuery.isLoading) return <p className="text-sm text-slate-500">Folyo yükleniyor…</p>;
  if (!folio) return <p className="text-sm text-red-600">Folyo görüntülenemedi.</p>;

  return (
    <section className="mt-6 border-t border-slate-200 pt-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="m-0 text-sm font-semibold text-slate-900">Folyo hareketleri</h3>
        <span className="text-lg font-semibold text-slate-900">{formatMoney(folio.balanceMinor, folio.currency)}</span>
      </div>
      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {folio.entries.map((entry) => (
          <div key={entry.id} className="flex items-center gap-3 px-3 py-3">
            <span className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500">{entry.type === "payment" ? <CreditCard size={14} /> : <Banknote size={14} />}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-slate-700">{entry.description}</span>
              {entry.type === "payment" && entry.paymentMethod && <span className="mt-0.5 block text-[11px] text-slate-400">{folioPaymentMethodLabels[entry.paymentMethod]}</span>}
              {entry.type === "extra" && entry.category && <span className="mt-0.5 block text-[11px] text-slate-400">{entry.category === "room" ? "Oda" : folioChargeCategoryLabels[entry.category]}</span>}
            </span>
            <span className="text-sm font-medium text-slate-800">{entry.type === "payment" || entry.type === "discount" || entry.type === "reversal" ? "−" : "+"}{formatMoney(entry.amountMinor, folio.currency)}</span>
          </div>
        ))}
      </div>
      {!folio.isClosed && bookingStatus !== "cancelled" && (
        <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1 sm:col-span-2" aria-label="Folyo hareket türü">
            <button type="button" aria-pressed={entryMode === "charge"} disabled={mutation.isPending} onClick={() => setEntryMode("charge")} className={cn("focus-ring inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition", entryMode === "charge" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}><ReceiptText size={15} /> Ekstra ekle</button>
            <button type="button" aria-pressed={entryMode === "payment"} disabled={mutation.isPending} onClick={() => setEntryMode("payment")} className={cn("focus-ring inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition", entryMode === "payment" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100")}><CreditCard size={15} /> Tahsilat al</button>
          </div>
          <MoneyInput value={amount} onValueChange={setAmount} currency={folio.currency} aria-label="Tutar" placeholder="0,00" />
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder={entryMode === "charge" ? "Ekstra açıklaması" : "Açıklama (isteğe bağlı)"} className="focus-ring h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
          {entryMode === "charge" ? <>
            <Select value={chargeCategory} onValueChange={(value) => setChargeCategory(value as FolioChargeCategory)} options={folioChargeCategoryOptions} placeholder="Ekstra kategorisi seçin" ariaLabel="Ekstra kategorisi" />
            <Button variant="secondary" disabled={!amount || !description || !chargeCategory || mutation.isPending} onClick={() => { if (chargeCategory) mutation.mutate({ kind: "charges", category: chargeCategory }); }}><Plus size={15} /> Ekstra ekle</Button>
          </> : <>
            <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as FolioPaymentMethod)} options={folioPaymentMethodOptions} placeholder="Ödeme yöntemi seçin" ariaLabel="Ödeme yöntemi" />
            <Button disabled={!amount || !paymentMethod || mutation.isPending} onClick={() => { if (paymentMethod) mutation.mutate({ kind: "payments", paymentMethod }); }}><CreditCard size={15} /> Tahsilat al</Button>
          </>}
        </div>
      )}
      {mutation.error && <p className="mt-2 text-xs text-red-600">{mutation.error.message}</p>}
    </section>
  );
}
