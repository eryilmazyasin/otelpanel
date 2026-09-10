import { LoaderCircle } from "lucide-react";

import { cn } from "../../lib/cn.js";
import type { ButtonProps } from "./Button.types.js";

export function Button({ children, className, disabled, loading = false, variant = "primary", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "focus-ring relative inline-flex items-center justify-center rounded-lg font-medium transition disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-10 px-3 text-xs lg:h-8" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-teal-700 text-white hover:bg-teal-800",
        variant === "secondary" && "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100",
        variant === "danger" && "bg-red-700 text-white hover:bg-red-800",
        className,
      )}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      {...props}
    >
      <span className={cn("inline-flex items-center justify-center gap-2", loading && "opacity-0")}>{children}</span>
      {loading && <LoaderCircle className="absolute animate-spin" size={size === "sm" ? 14 : 16} aria-hidden="true" />}
    </button>
  );
}
