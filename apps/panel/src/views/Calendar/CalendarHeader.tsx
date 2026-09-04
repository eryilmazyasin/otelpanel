import { addDays, format, isSameDay, isSameMonth, startOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, ChevronLeft, ChevronRight, Plus, Rows3 } from "lucide-react";

import { Button } from "../../components/ui/Button.js";
import { cn } from "../../lib/cn.js";
import type { CalendarHeaderProps } from "./Calendar.types.js";

export function CalendarHeader({ from, view, onViewChange, onPrevious, onNext, onToday, onNew }: CalendarHeaderProps) {
  const periodEnd = addDays(from, 13);
  const periodLabel = isSameMonth(from, periodEnd)
    ? `${format(from, "d", { locale: tr })}–${format(periodEnd, "d MMM", { locale: tr })}`
    : `${format(from, "d MMM", { locale: tr })}–${format(periodEnd, "d MMM", { locale: tr })}`;
  const isToday = isSameDay(from, startOfDay(new Date()));

  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="mr-auto">
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">{view === "tape" ? "Rezervasyon takvimi" : "Oda durumu"}</h1>
        <p className="mb-0 mt-1 text-sm text-slate-500">{view === "tape" ? from.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) : "Tesisin anlık operasyon görünümü"}</p>
      </div>
      {view === "tape" && <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white px-1">
        <button onClick={onPrevious} className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50" aria-label="Önceki dönem"><ChevronLeft size={16} /></button>
        <span className="min-w-24 px-2 text-center text-xs font-medium text-slate-700">{periodLabel}</span>
        <button onClick={onNext} className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50" aria-label="Sonraki dönem"><ChevronRight size={16} /></button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button onClick={onToday} disabled={isToday} className="focus-ring h-8 rounded-md px-2.5 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent">Bugün</button>
      </div>}
      <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-white px-1">
        <button onClick={() => onViewChange("tape")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-md px-3 text-xs", view === "tape" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500")}><Rows3 size={14} /> Çizelge</button>
        <button onClick={() => onViewChange("rooms")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-md px-3 text-xs", view === "rooms" ? "bg-slate-100 font-medium text-slate-900" : "text-slate-500")}><BedDouble size={14} /> Oda durumu</button>
      </div>
      <Button onClick={onNew}><Plus size={16} /> Yeni rezervasyon</Button>
    </div>
  );
}
