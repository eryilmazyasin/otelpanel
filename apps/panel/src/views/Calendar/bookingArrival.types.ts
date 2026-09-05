import type { Booking } from "../../types.js";

export type BookingArrivalAttention = {
  kind: "due_today" | "overdue";
  label: string;
  checkIn: string;
};

export type BookingArrivalInput = Pick<Booking, "status" | "rooms">;
