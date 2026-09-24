import type { z } from "zod";

import type { CancellationReason, FolioDisposition, RoomOutOfService } from "@otelpanel/contracts";

import type { Booking, CalendarSelection, CalendarView, Room } from "../../types.js";
import type { bookingStayFormSchema, reservationFormSchema } from "./reservationForm.js";

export type BookingActionInput =
  | { action: "check-in" | "check-out" }
  | { action: "no-show"; folioDisposition: FolioDisposition }
  | { action: "cancel"; cancellationReason: CancellationReason; cancellationNote?: string; folioDisposition: FolioDisposition };

export type CalendarHeaderProps = {
  onNew: () => void;
  newReservationDisabled?: boolean;
};

export type CalendarToolbarProps = {
  from: Date;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
};

export type CalendarBoardProps = {
  dates: Date[];
  businessDate: string;
  rooms: Room[];
  bookings: Booking[];
  outOfServiceEntries: RoomOutOfService[];
  onSelectBooking: (booking: Booking) => void;
  onSelectCell: (selection: Exclude<CalendarSelection, null>) => void;
};

export type RoomStatusFilter = "all" | "occupied" | "arriving" | "available" | "attention";

export type RoomCardState = Exclude<RoomStatusFilter, "all">;

export type RoomStatusSnapshot = {
  room: Room;
  booking: Booking | null;
  bookingRoom: Booking["rooms"][number] | null;
  outOfServiceEntry: RoomOutOfService | null;
  state: RoomCardState;
};

export type RoomStatusBoardProps = {
  today: Date;
  rooms: Room[];
  bookings: Booking[];
  outOfServiceEntries: RoomOutOfService[];
  onSelectBooking: (booking: Booking) => void;
  onSelectCell: (selection: Exclude<CalendarSelection, null>) => void;
};

export type ReservationFormValues = z.input<typeof reservationFormSchema>;

export type BookingStayFormValues = z.input<typeof bookingStayFormSchema>;

export type BookingStayEditorProps = {
  booking: Booking;
  rooms: Room[];
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onSaved: () => void;
};
