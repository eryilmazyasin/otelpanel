import { cn } from "../../lib/cn.js";
import type { EmptyStateProps } from "./EmptyState.types.js";

export function EmptyState({ title, description, icon, actions, embedded = false, className }: EmptyStateProps) {
  return (
    <div className={cn("p-10 text-center", !embedded && "rounded-xl border border-dashed border-slate-300 bg-white", className)}>
      <span className="mx-auto grid size-8 place-items-center text-slate-300">{icon}</span>
      <p className="mb-0 mt-3 text-sm font-medium text-slate-700">{title}</p>
      <p className="mb-0 mt-1 text-xs leading-5 text-slate-500">{description}</p>
      {actions && <div className="mt-4 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}
