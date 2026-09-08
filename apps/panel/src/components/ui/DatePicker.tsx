import * as Popover from "@radix-ui/react-popover";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { DayPicker } from "react-day-picker";
import { tr } from "react-day-picker/locale";

import { cn } from "../../lib/cn.js";
import type { DatePickerProps } from "./DatePicker.types.js";

const parseDate = (value?: string) => value ? new Date(`${value}T12:00:00`) : undefined;

export function DatePicker({ id, value, placeholder = "Tarih seçin", ariaLabel, disabled, invalid, minDate, maxDate, showTodayShortcut = true, className, onValueChange }: DatePickerProps) {
  const selected = parseDate(value);
  const minimum = parseDate(minDate);
  const maximum = parseDate(maxDate);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(selected ?? new Date());
  const selectDate = (date: Date | undefined) => {
    if (!date) return;
    const nextValue = format(date, "yyyy-MM-dd");
    if (minDate && nextValue < minDate) return;
    if (maxDate && nextValue > maxDate) return;
    onValueChange(nextValue);
    setMonth(date);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={(nextOpen) => {
      if (nextOpen && selected) setMonth(selected);
      setOpen(nextOpen);
    }}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          className={cn(
            "focus-ring flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 text-left text-sm text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 aria-invalid:border-red-400",
            className,
          )}
        >
          <span className={cn("truncate", !selected && "text-slate-400")}>{selected ? format(selected, "d MMM yyyy, EEE", { locale: tr }) : placeholder}</span>
          <CalendarDays className="shrink-0 text-slate-400" size={16} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={5} collisionPadding={8} align="start" className="z-[80] rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <DayPicker
            mode="single"
            locale={tr}
            weekStartsOn={1}
            showOutsideDays
            selected={selected}
            disabled={minimum && maximum ? [{ before: minimum }, { after: maximum }] : minimum ? { before: minimum } : maximum ? { after: maximum } : undefined}
            month={month}
            onMonthChange={setMonth}
            onSelect={selectDate}
            classNames={{
              root: "w-[280px]",
              months: "relative",
              month: "space-y-2",
              month_caption: "flex h-9 items-center justify-center",
              caption_label: "text-sm font-semibold capitalize text-slate-800",
              nav: "absolute inset-x-0 top-0 z-10 flex justify-between",
              button_previous: "focus-ring grid size-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100",
              button_next: "focus-ring grid size-9 place-items-center rounded-md text-slate-500 hover:bg-slate-100",
              month_grid: "w-full border-collapse",
              weekdays: "grid grid-cols-7",
              weekday: "grid h-8 place-items-center text-[11px] font-medium uppercase text-slate-400",
              weeks: "block",
              week: "grid grid-cols-7",
              day: "grid size-10 place-items-center text-center",
              day_button: "focus-ring grid size-9 place-items-center rounded-md text-sm text-slate-700 hover:bg-slate-100",
              selected: "[&>button]:bg-teal-700 [&>button]:font-semibold [&>button]:text-white [&>button]:hover:bg-teal-800",
              today: "[&>button]:ring-1 [&>button]:ring-inset [&>button]:ring-teal-600",
              outside: "[&>button]:text-slate-300",
              disabled: "[&>button]:pointer-events-none [&>button]:opacity-35",
              hidden: "invisible",
            }}
          />
          {showTodayShortcut && <div className="mt-2 flex justify-end border-t border-slate-100 pt-2">
            <button type="button" onClick={() => selectDate(new Date())} className="focus-ring rounded-md px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50">Bugün</button>
          </div>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
