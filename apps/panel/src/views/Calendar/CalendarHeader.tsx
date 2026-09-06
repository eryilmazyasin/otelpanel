import { addDays, format, isSameDay, isSameMonth, startOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, CalendarRange, ChevronLeft, ChevronRight, Plus, Rows3 } from "lucide-react";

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
    <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center">
      <div className="mr-auto flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
          {view === "tape" ? <CalendarRange size={21} /> : <BedDouble size={21} />}
        </span>
        <div>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-950">{view === "tape" ? "Rezervasyon takvimi" : "Oda durumu"}</h1>
          <p className="mb-0 mt-0.5 text-sm text-slate-500">{view === "tape" ? from.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) : "Bugünün oda ve konaklama operasyonu"}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      {view === "tape" && <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-white px-1 shadow-sm shadow-slate-200/40">
        <button onClick={onPrevious} className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50" aria-label="Önceki dönem"><ChevronLeft size={16} /></button>
        <span className="min-w-24 px-2 text-center text-xs font-semibold text-slate-700">{periodLabel}</span>
        <button onClick={onNext} className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50" aria-label="Sonraki dönem"><ChevronRight size={16} /></button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button onClick={onToday} disabled={isToday} className="focus-ring h-8 rounded-md px-2.5 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent">Bugün</button>
      </div>}
      <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm shadow-slate-200/40" aria-label="Takvim görünümü">
        <button type="button" aria-pressed={view === "tape"} onClick={() => onViewChange("tape")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-lg px-3 text-xs transition", view === "tape" ? "bg-slate-900 font-medium text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800")}><Rows3 size={14} /> Çizelge</button>
        <button type="button" aria-pressed={view === "rooms"} onClick={() => onViewChange("rooms")} className={cn("focus-ring flex h-8 items-center gap-2 rounded-lg px-3 text-xs transition", view === "rooms" ? "bg-slate-900 font-medium text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800")}><BedDouble size={14} /> Oda durumu</button>
      </div>
      <Button onClick={onNew} className="ml-auto sm:ml-0"><Plus size={16} /> Yeni rezervasyon</Button>
      </div>
    </div>
  );
}
