import { format, startOfDay } from "date-fns";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { CalendarUiState } from "../types.js";

export const useCalendarStore = create<CalendarUiState>()(persist(
  (set) => ({
    fromIso: format(startOfDay(new Date()), "yyyy-MM-dd"),
    view: "tape",
    roomStatusFilter: "all",
    roomSearch: "",
    setFromIso: (fromIso) => set({ fromIso }),
    setView: (view) => set({ view }),
    setRoomStatusFilter: (roomStatusFilter) => set({ roomStatusFilter }),
    setRoomSearch: (roomSearch) => set({ roomSearch }),
  }),
  {
    name: "otelpanel-calendar-ui",
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ fromIso, view, roomStatusFilter, roomSearch }) => ({ fromIso, view, roomStatusFilter, roomSearch }),
  },
));
