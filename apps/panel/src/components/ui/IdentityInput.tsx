import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { cn } from "../../lib/cn.js";
import type { IdentityInputProps } from "./IdentityInput.types.js";
import { useIdentityReveal } from "./useIdentityReveal.js";

export function IdentityInput({ label, hasStoredIdentity, revealPath = "", errorMessage, helperText, className, onChange, onFocus, ...inputProps }: IdentityInputProps) {
  const [hasReplacementValue, setHasReplacementValue] = useState(false);
  const identity = useIdentityReveal({ revealPath });
  const canReveal = hasStoredIdentity && Boolean(revealPath) && !hasReplacementValue;

  return (
    <label className="text-xs font-medium text-slate-600">
      {label}
      <span className="relative mt-1.5 block">
        <input
          {...inputProps}
          type="text"
          className={cn("focus-ring h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400", canReveal && "pr-11", className)}
          placeholder={hasStoredIdentity ? "•••••••••••" : inputProps.placeholder}
          onChange={(event) => {
            setHasReplacementValue(Boolean(event.currentTarget.value));
            if (identity.identityNumber) identity.hide();
            onChange?.(event);
          }}
          onFocus={(event) => {
            if (identity.identityNumber) identity.hide();
            onFocus?.(event);
          }}
        />
        {identity.identityNumber && !hasReplacementValue && <span className="pointer-events-none absolute inset-y-px left-px right-10 flex items-center rounded-l-lg bg-white px-3 font-mono text-sm font-medium tracking-wide text-slate-800">{identity.identityNumber}</span>}
        {canReveal && <button
          type="button"
          aria-label={identity.identityNumber ? "Kimlik numarasını gizle" : "Kimlik numarasını göster"}
          title={identity.identityNumber ? "Gizle" : "Göster"}
          disabled={identity.isLoading}
          className="focus-ring absolute inset-y-0 right-0 grid w-10 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-wait disabled:opacity-50"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => identity.identityNumber ? identity.hide() : void identity.reveal()}
        >
          {identity.identityNumber ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>}
      </span>
      {errorMessage && <span className="mt-1 block text-red-600">{errorMessage}</span>}
      {!errorMessage && helperText && <span className="mt-1 block font-normal text-amber-700">{helperText}</span>}
      {identity.errorMessage && <span className="mt-1 block text-red-600">{identity.errorMessage}</span>}
    </label>
  );
}
