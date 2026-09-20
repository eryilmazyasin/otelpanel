import { format, startOfDay } from "date-fns";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { getFocusedCalendarPeriodStart } from "../lib/calendarPeriod.js";
import type { CalendarUiState } from "../types.js";

const getDefaultFromIso = () => format(getFocusedCalendarPeriodStart(startOfDay(new Date())), "yyyy-MM-dd");

export const useCalendarStore = create<CalendarUiState>()(persist(
  (set) => ({
    fromIso: getDefaultFromIso(),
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
    version: 2,
    storage: createJSONStorage(() => sessionStorage),
    partialize: ({ view, roomStatusFilter, roomSearch }) => ({ view, roomStatusFilter, roomSearch }),
    // Calendar navigation is temporary; a new browser session must always reopen around the current date.
    migrate: (persistedState) => ({
      ...(persistedState as Partial<CalendarUiState>),
      fromIso: getDefaultFromIso(),
    }),
  },
));
