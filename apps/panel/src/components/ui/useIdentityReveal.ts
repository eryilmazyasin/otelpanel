import { useEffect, useRef, useState } from "react";

import { apiRequest } from "../../lib/api.js";
import type { IdentityRevealResponse } from "./IdentityReveal.types.js";
import type { UseIdentityRevealOptions, UseIdentityRevealResult } from "./useIdentityReveal.types.js";

export function useIdentityReveal({ revealPath }: UseIdentityRevealOptions): UseIdentityRevealResult {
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
      const result = await apiRequest<IdentityRevealResponse>(revealPath, {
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

  return { identityNumber, isLoading, errorMessage, reveal, hide };
}
