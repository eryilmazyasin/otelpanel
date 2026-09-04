import { Search } from "lucide-react";

import { cn } from "../../lib/cn.js";
import type { FilterToolbarProps } from "./FilterToolbar.types.js";

export function FilterToolbar<T extends string>({
  options,
  value,
  onValueChange,
  searchValue,
  onSearchChange,
  searchLabel,
  searchPlaceholder,
}: FilterToolbarProps<T>) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="calendar-scrollbar flex gap-1.5 overflow-x-auto py-0.5">
        {options.map((option) => (
          <button key={option.value} onClick={() => onValueChange(option.value)} className={cn(
            "focus-ring shrink-0 rounded-full border px-2.5 py-1.5 text-xs font-medium transition",
            value === option.value ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
          )}>
            {option.label} <span className={cn("ml-1", value === option.value ? "text-white/75" : "text-slate-400")}>{option.count}</span>
          </button>
        ))}
      </div>
      <label className="relative block w-full lg:w-64">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
        <span className="sr-only">{searchLabel}</span>
        <input
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className="focus-ring h-8 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-xs"
          placeholder={searchPlaceholder}
        />
      </label>
    </div>
  );
}
