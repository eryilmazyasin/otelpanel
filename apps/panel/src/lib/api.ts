import { sessionContextSchema, type SessionContext } from "@otelpanel/contracts";

import { useAuthStore } from "../store/auth.js";
import type { ApiEnvelope } from "../types.js";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000/v1";
let refreshPromise: Promise<SessionContext | null> | null = null;

export class ApiClientError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export const refreshSession = async () => {
  if (!refreshPromise) {
    refreshPromise = fetch(`${apiUrl}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return null;
        const payload = await response.json() as ApiEnvelope<unknown>;
        return sessionContextSchema.parse(payload.data);
      })
      .finally(() => { refreshPromise = null; });
  }
  const session = await refreshPromise;
  useAuthStore.getState().setSession(session);
  return session;
};

export const apiRequest = async <T>(path: string, init: RequestInit = {}, retry = true): Promise<T> => {
  const token = useAuthStore.getState().session?.accessToken;
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body === undefined || init.body === null ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (response.status === 401 && retry && !path.startsWith("/auth/")) {
    const session = await refreshSession();
    if (session) return apiRequest<T>(path, init, false);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new ApiClientError(response.status, payload?.error?.message ?? "İşlem tamamlanamadı.");
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json() as ApiEnvelope<T>;
  return payload.data;
};

export const login = (username: string, password: string) => apiRequest<SessionContext>("/auth/login", {
  method: "POST",
  body: JSON.stringify({ username, password }),
});

export const logout = () => apiRequest<void>("/auth/logout", { method: "POST" });
