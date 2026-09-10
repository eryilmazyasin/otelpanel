import { CircleAlert } from "lucide-react";

import { cn } from "../../lib/cn.js";
import { Button } from "./Button.js";
import type { ErrorStateProps } from "./ErrorState.types.js";

export function ErrorState({ message, actionLabel = "Tekrar dene", onAction, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn("flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center", className)}>
      <span className="flex min-w-0 items-start gap-2"><CircleAlert className="mt-0.5 shrink-0" size={17} aria-hidden="true" /><span className="min-w-0">{message}</span></span>
      {onAction && <Button type="button" size="sm" variant="secondary" className="shrink-0" onClick={onAction}>{actionLabel}</Button>}
    </div>
  );
}
