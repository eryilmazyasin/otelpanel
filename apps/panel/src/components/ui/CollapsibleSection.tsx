import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "../../lib/cn.js";
import type { CollapsibleSectionProps } from "./CollapsibleSection.types.js";

export function CollapsibleSection({
  title,
  summary,
  children,
  defaultOpen = false,
  className,
  contentClassName,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className={cn("overflow-hidden rounded-lg border border-slate-200 bg-slate-50", className)}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((current) => !current)}
        className="focus-ring flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-slate-100/70"
      >
        <span className="min-w-0">
          <strong className="block text-sm font-semibold text-slate-900">{title}</strong>
          {summary && <span className="mt-0.5 block truncate text-xs text-slate-500">{summary}</span>}
        </span>
        <ChevronDown className={cn("shrink-0 text-slate-400 transition-transform", isOpen && "rotate-180")} size={16} />
      </button>
      {isOpen && <div id={contentId} className={cn("border-t border-slate-200 p-3", contentClassName)}>{children}</div>}
    </section>
  );
}
