import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "../../components/ui/Button.js";
import { apiRequest } from "../../lib/api.js";
import type { IdentityRevealProps, IdentityRevealResponse } from "./IdentityReveal.types.js";

export function IdentityReveal({ bookingId, guestId, hasIdentityNumber }: IdentityRevealProps) {
  const [identityNumber, setIdentityNumber] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setIdentityNumber(null);
  };

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  const reveal = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await apiRequest<IdentityRevealResponse>(`/bookings/${bookingId}/guests/${guestId}/identity/reveal`, {
        method: "POST",
        cache: "no-store",
      });
      setIdentityNumber(result.identityNumber);
      hideTimer.current = setTimeout(() => {
        hideTimer.current = null;
        setIdentityNumber(null);
      }, result.expiresInSeconds * 1_000);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Kimlik bilgisi görüntülenemedi.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!hasIdentityNumber) return <span className="text-xs text-amber-700">Kimlik bilgisi eklenmemiş</span>;

  return (
    <div>
      <div className="flex items-center gap-2">
        <code className="min-w-[116px] rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold tracking-wide text-slate-700" aria-live="polite">
          {identityNumber ?? "•••••••••••"}
        </code>
        {identityNumber
          ? <Button type="button" size="sm" variant="ghost" onClick={hide}><EyeOff size={14} /> Gizle</Button>
          : <Button type="button" size="sm" variant="ghost" disabled={isLoading} onClick={reveal}><Eye size={14} /> {isLoading ? "Açılıyor…" : "Göster"}</Button>}
      </div>
      {identityNumber && <span className="mt-1 block text-[11px] text-slate-400">30 saniye sonra otomatik gizlenir.</span>}
      {errorMessage && <span className="mt-1 block text-xs text-red-600">{errorMessage}</span>}
    </div>
  );
}
