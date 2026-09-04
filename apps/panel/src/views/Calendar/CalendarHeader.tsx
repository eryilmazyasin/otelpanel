import { ChevronLeft, ChevronRight, LayoutGrid, Plus, Rows3 } from "lucide-react";

import { Button } from "../../components/ui/Button.js";
import { cn } from "../../lib/cn.js";
import type { CalendarHeaderProps } from "./Calendar.types.js";

export function CalendarHeader({ from, view, onViewChange, onPrevious, onNext, onToday, onNew }: CalendarHeaderProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="mr-auto">
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">Rezervasyon takvimi</h1>
        <p className="mb-0 mt-1 text-sm text-slate-500">{from.toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}</p>
      </div>
      <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1">
        <button onClick={onPrevious} className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-50" aria-label="Önceki dönem"><ChevronLeft size={16} /></button>
        <button onClick={onToday} className="focus-ring px-3 text-xs font-medium text-slate-700">Bugün</button>
        <button onClick={onNext} className="focus-ring rounded-md p-2 text-slate-500 hover:bg-slate-50" aria-label="Sonraki dönem"><ChevronRight size={16} /></button>
      </div>
      <div className="flex rounded-lg border border-slate-200 bg-white p-1">
        <button onClick={() => onViewChange("tape")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-md px-3 text-xs", view === "tape" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500")}><Rows3 size={14} /> Çizelge</button>
        <button onClick={() => onViewChange("grid")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-md px-3 text-xs", view === "grid" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500")}><LayoutGrid size={14} /> Pano</button>
      </div>
      <Button onClick={onNew}><Plus size={16} /> Yeni rezervasyon</Button>
    </div>
  );
}
