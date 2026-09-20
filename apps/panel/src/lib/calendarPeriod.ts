import { subDays } from "date-fns";

export const calendarPeriodDayCount = 21;
export const calendarFocusDayOffset = 7;

export const getFocusedCalendarPeriodStart = (date: Date) => subDays(date, calendarFocusDayOffset);
