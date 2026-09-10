import { LoaderCircle } from "lucide-react";

import { cn } from "../../lib/cn.js";
import type { LoadingStateProps } from "./LoadingState.types.js";

export function LoadingState({ label, embedded = false, className }: LoadingStateProps) {
  return (
    <div className={cn("flex min-h-40 items-center justify-center gap-2 p-8 text-sm text-slate-500", !embedded && "rounded-xl border border-slate-200 bg-white", className)} aria-busy="true" aria-live="polite">
      <LoaderCircle className="shrink-0 animate-spin text-teal-700" size={17} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
