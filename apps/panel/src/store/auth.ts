import { create } from "zustand";

import type { AuthState } from "../types.js";

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  isBootstrapping: true,
  setSession: (session) => set({ session }),
  setBootstrapping: (isBootstrapping) => set({ isBootstrapping }),
}));
