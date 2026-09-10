import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Search, X } from "lucide-react";

import { cn } from "../../lib/cn.js";
import type { FilterToolbarProps } from "./FilterToolbar.types.js";

export function FilterToolbar<T extends string>({
  options,
  value,
  onValueChange,
  filterLabel = "Liste filtresi",
  compactFilterLabel = "Durum",
  countNoun = "kayıt",
  searchValue,
  onSearchChange,
  searchLabel,
  searchPlaceholder,
  actions,
}: FilterToolbarProps<T>) {
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-white px-3 py-2.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className="focus-ring flex h-10 w-full shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 text-left transition hover:border-slate-400 sm:w-[17rem] 2xl:hidden" aria-label={filterLabel}>
            <span className="min-w-0 flex-1 whitespace-nowrap text-xs text-slate-700"><span className="text-slate-400">{compactFilterLabel}:</span> <strong className="font-medium">{selectedOption?.label}</strong></span>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium tabular-nums text-slate-600">{selectedOption?.count ?? 0} {countNoun}</span>
            <ChevronDown size={13} className="shrink-0 text-slate-400" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={6} collisionPadding={10} className="z-[80] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl 2xl:hidden">
            <p className="mb-1 mt-0 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Filtreler</p>
            {options.map((option) => <button key={option.value} type="button" onClick={() => onValueChange(option.value)} className={cn("focus-ring flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-50", value === option.value && "bg-teal-50 hover:bg-teal-50")}>
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", value === option.value ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 text-transparent")}><Check size={12} /></span>
              <span className="min-w-0 flex-1 text-sm font-medium text-slate-700">{option.label}</span>
              <span className="shrink-0 text-xs tabular-nums text-slate-400">{option.count} {countNoun}</span>
            </button>)}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <div className="hidden min-w-0 flex-1 gap-1.5 py-0.5 2xl:flex">
        {options.map((option) => (
          <button key={option.value} onClick={() => onValueChange(option.value)} className={cn(
            "focus-ring shrink-0 rounded-full border px-2.5 py-1.5 text-xs font-medium transition",
            value === option.value ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
          )}>
            {option.label} <span className={cn("ml-1", value === option.value ? "text-white/75" : "text-slate-400")}>{option.count}</span>
          </button>
        ))}
      </div>
      <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap lg:w-auto">
        <label className="relative block min-w-0 flex-1 lg:w-64 lg:flex-none">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <span className="sr-only">{searchLabel}</span>
          <input
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            className="focus-ring h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-10 text-xs lg:h-8 lg:pr-8"
            placeholder={searchPlaceholder}
          />
          {searchValue && <button type="button" onClick={() => onSearchChange("")} className="focus-ring absolute right-0 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:right-1.5 lg:size-5" aria-label="Aramayı temizle"><X size={13} /></button>}
        </label>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </div>
  );
}
