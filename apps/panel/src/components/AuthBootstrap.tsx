import { useEffect } from "react";

import { refreshSession } from "../lib/api.js";
import { useAuthStore } from "../store/auth.js";

export function AuthBootstrap() {
  const setBootstrapping = useAuthStore((state) => state.setBootstrapping);

  useEffect(() => {
    refreshSession().finally(() => setBootstrapping(false));
  }, [setBootstrapping]);

  return null;
}
