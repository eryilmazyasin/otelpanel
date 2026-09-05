import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "../../components/ui/Button.js";
import { MoneyInput } from "../../components/ui/MoneyInput.js";
import type { MoneyInputValue } from "../../components/ui/MoneyInput.types.js";
import { apiRequest } from "../../lib/api.js";
import type { Folio, FolioPanelProps } from "../../types.js";

const formatMoney = (amount: string, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(amount) / 100);

export function FolioPanel({ folioId, bookingStatus }: FolioPanelProps) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState<MoneyInputValue>("");
  const [description, setDescription] = useState("");
  const folioQuery = useQuery({ queryKey: ["folio", folioId], queryFn: () => apiRequest<Folio>(`/folios/${folioId}`) });
  const mutation = useMutation({
    mutationFn: (kind: "charges" | "payments") => apiRequest(`/folios/${folioId}/${kind}`, {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify(kind === "charges"
        ? { amountMinor: Math.round(Number(amount) * 100).toString(), description, category: "other" }
        : { amountMinor: Math.round(Number(amount) * 100).toString(), description: description || "Tahsilat", method: "credit_card" }),
    }),
    onSuccess: async () => {
      setAmount("");
      setDescription("");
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
            <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{entry.description}</span>
            <span className="text-sm font-medium text-slate-800">{entry.type === "payment" || entry.type === "discount" || entry.type === "reversal" ? "−" : "+"}{formatMoney(entry.amountMinor, folio.currency)}</span>
          </div>
        ))}
      </div>
      {!folio.isClosed && bookingStatus !== "cancelled" && (
        <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
          <MoneyInput value={amount} onValueChange={setAmount} currency={folio.currency} aria-label="Tutar" placeholder="0,00" />
          <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Açıklama" className="focus-ring h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
          <Button variant="secondary" disabled={!amount || !description || mutation.isPending} onClick={() => mutation.mutate("charges")}><Plus size={15} /> Ekstra ekle</Button>
          <Button disabled={!amount || mutation.isPending} onClick={() => mutation.mutate("payments")}><CreditCard size={15} /> Tahsilat al</Button>
        </div>
      )}
      {mutation.error && <p className="mt-2 text-xs text-red-600">{mutation.error.message}</p>}
    </section>
  );
}
