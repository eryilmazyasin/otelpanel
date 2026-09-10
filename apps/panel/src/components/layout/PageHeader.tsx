import { cn } from "../../lib/cn.js";
import type { PageHeaderProps } from "./PageHeader.types.js";

export function PageHeader({ title, description, eyebrow, icon, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col items-start justify-between gap-4 sm:flex-row", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">{icon}</span>}
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 mt-0 text-sm font-medium text-teal-700">{eyebrow}</p>}
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mb-0 mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
        </div>
      </div>
      {actions && <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div>}
    </header>
  );
}
