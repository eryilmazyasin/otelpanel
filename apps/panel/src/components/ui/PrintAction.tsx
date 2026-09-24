import { Printer } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "../../lib/cn.js";
import type { PrintActionProps } from "./PrintAction.types.js";

export const printActionClassName = (compact = false, className?: string) => cn(
  "focus-ring inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white font-medium text-slate-700 transition hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50",
  compact ? "px-3 text-xs lg:h-8 lg:px-2.5" : "px-4 text-sm",
  className,
);

export function PrintAction({ href, disabled, compact = false, label = "Yazdır", className }: PrintActionProps) {
  const content = <><Printer size={compact ? 14 : 15} />{label}</>;

  if (href && !disabled) return <Link to={href} target="_blank" rel="noreferrer" className={printActionClassName(compact, className)}>{content}</Link>;

  return <button type="button" disabled={disabled} onClick={() => window.print()} className={printActionClassName(compact, className)}>{content}</button>;
}
