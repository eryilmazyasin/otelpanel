import type { z } from "zod";

import type { Booking, CalendarSelection, CalendarView, Room } from "../../types.js";
import type { reservationFormSchema } from "./reservationForm.js";

export type CalendarHeaderProps = {
  from: Date;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onNew: () => void;
};

export type CalendarBoardProps = {
  dates: Date[];
  rooms: Room[];
  bookings: Booking[];
  onSelectBooking: (booking: Booking) => void;
  onSelectCell: (selection: Exclude<CalendarSelection, null>) => void;
};

export type ReservationFormValues = z.input<typeof reservationFormSchema>;
