import { CalendarRange, Plus } from "lucide-react";

import { Button } from "../../components/ui/Button.js";
import type { CalendarHeaderProps } from "./Calendar.types.js";

export function CalendarHeader({ onNew }: CalendarHeaderProps) {
  return (
    <div className="mb-5 flex flex-col items-start gap-4 sm:flex-row">
      <div className="mr-auto flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700"><CalendarRange size={21} /></span>
        <div>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-950">Rezervasyonlar</h1>
          <p className="mb-0 mt-0.5 text-sm text-slate-500">Takvim, oda durumu ve günlük konaklama operasyonları</p>
        </div>
      </div>
      <Button onClick={onNew} className="w-full shrink-0 sm:w-auto"><Plus size={16} /> Yeni rezervasyon</Button>
    </div>
  );
}
