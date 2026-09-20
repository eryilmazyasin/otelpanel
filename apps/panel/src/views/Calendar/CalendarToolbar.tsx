import { addDays, format, isSameDay, isSameMonth, startOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import { BedDouble, CalendarDays, ChevronLeft, ChevronRight, Rows3 } from "lucide-react";

import { calendarFocusDayOffset, calendarPeriodDayCount } from "../../lib/calendarPeriod.js";
import { cn } from "../../lib/cn.js";
import type { CalendarToolbarProps } from "./Calendar.types.js";

export function CalendarToolbar({ from, view, onViewChange, onPrevious, onNext, onToday }: CalendarToolbarProps) {
  const periodEnd = addDays(from, calendarPeriodDayCount - 1);
  const periodLabel = isSameMonth(from, periodEnd)
    ? `${format(from, "d", { locale: tr })}–${format(periodEnd, "d MMM", { locale: tr })}`
    : `${format(from, "d MMM", { locale: tr })}–${format(periodEnd, "d MMM", { locale: tr })}`;
  const isToday = isSameDay(addDays(from, calendarFocusDayOffset), startOfDay(new Date()));

  return (
    <div className="flex flex-col gap-3 border-b border-slate-200 px-3 py-3 sm:px-4 lg:flex-row lg:items-center">
      <div className="mr-auto flex items-center gap-2">
        <CalendarDays size={17} className="text-teal-700" />
        <div><h2 className="m-0 text-sm font-semibold text-slate-900">Takvim</h2><p className="mb-0 mt-0.5 text-xs text-slate-500">{view === "tape" ? "Rezervasyon tarihlerini ve oda dağılımını inceleyin" : "Bugünün oda ve konaklama durumunu inceleyin"}</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        {view === "tape" && <div className="flex h-12 items-center rounded-lg border border-slate-200 bg-white px-1 lg:h-9">
          <button type="button" onClick={onPrevious} className="focus-ring flex size-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50 lg:size-7" aria-label="Önceki dönem"><ChevronLeft size={15} /></button>
          <span className="min-w-24 px-2 text-center text-xs font-semibold text-slate-700">{periodLabel}</span>
          <button type="button" onClick={onNext} className="focus-ring flex size-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-50 lg:size-7" aria-label="Sonraki dönem"><ChevronRight size={15} /></button>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button type="button" onClick={onToday} disabled={isToday} className="focus-ring h-10 rounded-md px-2.5 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-default disabled:text-slate-300 disabled:hover:bg-transparent lg:h-7">Bugün</button>
        </div>}
        <div className="flex h-12 items-center rounded-lg border border-slate-200 bg-slate-50 p-1 lg:h-9" aria-label="Takvim görünümü">
          <button type="button" aria-pressed={view === "tape"} onClick={() => onViewChange("tape")} className={cn("focus-ring flex h-10 items-center gap-2 rounded-md px-3 text-xs transition lg:h-7", view === "tape" ? "bg-slate-900 font-medium text-white shadow-sm" : "text-slate-500 hover:bg-white hover:text-slate-800")}><Rows3 size={13} /> Çizelge</button>
          <button type="button" aria-pressed={view === "rooms"} onClick={() => onViewChange("rooms")} className={cn("focus-ring flex h-10 items-center gap-2 rounded-md px-3 text-xs transition lg:h-7", view === "rooms" ? "bg-slate-900 font-medium text-white shadow-sm" : "text-slate-500 hover:bg-white hover:text-slate-800")}><BedDouble size={13} /> Oda durumu</button>
        </div>
      </div>
    </div>
  );
}
