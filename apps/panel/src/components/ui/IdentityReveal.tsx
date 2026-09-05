import { Eye, EyeOff } from "lucide-react";

import { Button } from "./Button.js";
import type { IdentityRevealProps } from "./IdentityReveal.types.js";
import { useIdentityReveal } from "./useIdentityReveal.js";

export function IdentityReveal({ revealPath, hasIdentityNumber }: IdentityRevealProps) {
  const identity = useIdentityReveal({ revealPath });

  if (!hasIdentityNumber) return <span className="text-xs text-amber-700">Kimlik bilgisi eklenmemiş</span>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold tracking-wide text-slate-700" aria-live="polite">
          {identity.identityNumber ?? "•••••••••••"}
        </code>
        {identity.identityNumber
          ? <Button type="button" size="sm" variant="ghost" aria-label="Kimlik numarasını gizle" title="Gizle" onClick={identity.hide}><EyeOff size={14} /></Button>
          : <Button type="button" size="sm" variant="ghost" aria-label="Kimlik numarasını göster" title="Göster" disabled={identity.isLoading} onClick={() => void identity.reveal()}><Eye size={14} /></Button>}
      </div>
      {identity.errorMessage && <span className="mt-1 block text-xs text-red-600">{identity.errorMessage}</span>}
    </div>
  );
}
