import { cn } from "../../lib/cn.js";
import { Select } from "./Select.js";
import type { TabBarProps } from "./TabBar.types.js";

export function TabBar<T extends string>({ tabs, value, onValueChange, ariaLabel, className }: TabBarProps<T>) {
  return <div className={cn("rounded-xl bg-slate-200/60 p-1", className)}>
    <div className="sm:hidden">
      <Select value={value} options={tabs.map((tab) => ({ value: tab.value, label: tab.label }))} onValueChange={(nextValue) => {
        const selectedTab = tabs.find((tab) => tab.value === nextValue);
        if (selectedTab) onValueChange(selectedTab.value);
      }} ariaLabel={ariaLabel} className="border-0 bg-white shadow-sm" />
    </div>
    <div className="hidden gap-1 sm:grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={value === tab.value} aria-controls={tab.panelId} onClick={() => onValueChange(tab.value)} className={cn("focus-ring flex min-w-0 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition", value === tab.value ? "bg-white text-teal-800 shadow-sm" : "text-slate-600 hover:bg-white/50 hover:text-slate-900")}><tab.icon size={16} className="shrink-0" /><span className="truncate">{tab.label}</span></button>)}
    </div>
  </div>;
}
