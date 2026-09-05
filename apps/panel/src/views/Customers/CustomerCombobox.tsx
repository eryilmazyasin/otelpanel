import * as Popover from "@radix-ui/react-popover";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { Check, Search, UserRound, X } from "lucide-react";
import { useState } from "react";

import { apiRequest } from "../../lib/api.js";
import { useDebouncedValue } from "../../lib/useDebouncedValue.js";
import type { CustomerComboboxProps, CustomerSuggestion } from "./Customers.types.js";

const formatDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export function CustomerCombobox({ id = "customer-search", label = "Kayıtlı müşteriden seç", propertyId, selectedCustomer, onSelect }: CustomerComboboxProps) {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const suggestionsQuery = useQuery({
    queryKey: ["customer-suggestions", propertyId, debouncedSearch],
    queryFn: () => apiRequest<CustomerSuggestion[]>(`/customers/suggestions?${new URLSearchParams({ propertyId, q: debouncedSearch }).toString()}`),
    enabled: Boolean(propertyId) && debouncedSearch.length >= 2 && !selectedCustomer,
    staleTime: 30_000,
  });
  const suggestions = suggestionsQuery.data ?? [];

  if (selectedCustomer) {
    return (
      <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
        <div className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 items-start gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-teal-700"><Check size={15} /></span>
            <span className="min-w-0"><strong className="block truncate text-sm text-slate-900">{selectedCustomer.firstName} {selectedCustomer.lastName}</strong><span className="mt-0.5 block truncate text-xs text-slate-500">{selectedCustomer.phone || selectedCustomer.email || "İletişim bilgisi yok"} · {selectedCustomer.completedStayCount} geçmiş konaklama</span></span>
          </span>
          <button type="button" onClick={() => { onSelect(null); setSearch(""); }} className="focus-ring rounded-md p-1.5 text-slate-500 hover:bg-white" aria-label="Müşteri seçimini kaldır"><X size={15} /></button>
        </div>
      </div>
    );
  }

  return (
    <Popover.Root open={isOpen && search.trim().length >= 2} onOpenChange={setIsOpen}>
      <div>
      <label htmlFor={id} className="text-xs font-medium text-slate-600">{label} <span className="font-normal text-slate-400">(isteğe bağlı)</span></label>
      <Popover.Trigger asChild>
        <div className="relative mt-1.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input
            id={id}
            role="combobox"
            aria-expanded={isOpen && search.trim().length >= 2}
            aria-controls={`${id}-suggestions`}
            aria-autocomplete="list"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setIsOpen(true); }}
            onFocus={() => setIsOpen(true)}
            placeholder="Ad, telefon veya e-posta ara"
            autoComplete="off"
            className="focus-ring h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm placeholder:text-xs placeholder:text-slate-400"
          />
        </div>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          id={`${id}-suggestions`}
          role="listbox"
          align="start"
          sideOffset={5}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="z-[80] max-h-64 w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
        >
          {suggestionsQuery.isFetching && <p className="m-0 px-3 py-3 text-xs text-slate-500">Müşteriler aranıyor…</p>}
          {!suggestionsQuery.isFetching && suggestions.map((customer) => (
            <button key={customer.id} type="button" role="option" aria-selected="false" onClick={() => { onSelect(customer); setIsOpen(false); }} className="focus-ring flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left hover:bg-slate-50">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700"><UserRound size={15} /></span>
              <span className="min-w-0 flex-1"><strong className="block truncate text-sm font-medium text-slate-800">{customer.firstName} {customer.lastName}</strong><span className="mt-0.5 block truncate text-xs text-slate-500">{customer.phone || customer.email || "İletişim bilgisi yok"}</span><span className="mt-1 block text-[11px] text-slate-400">{customer.completedStayCount} konaklama{customer.lastStayOn ? ` · Son çıkış ${formatDate(customer.lastStayOn)}` : ""}</span></span>
            </button>
          ))}
          {!suggestionsQuery.isFetching && suggestions.length === 0 && <p className="m-0 px-3 py-3 text-xs leading-5 text-slate-500">Eşleşen müşteri bulunamadı. Bilgileri aşağıya girerek yeni müşteri oluşturabilirsiniz.</p>}
          {suggestionsQuery.error && <p className="m-0 px-3 py-3 text-xs text-red-600">{suggestionsQuery.error.message}</p>}
        </Popover.Content>
      </Popover.Portal>
      </div>
    </Popover.Root>
  );
}
