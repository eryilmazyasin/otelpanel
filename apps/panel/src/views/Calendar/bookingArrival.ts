import type { BookingArrivalAttention, BookingArrivalInput } from "./bookingArrival.types.js";

export const getBookingArrivalAttention = (booking: BookingArrivalInput, businessDate: string): BookingArrivalAttention | null => {
  if (booking.status !== "confirmed") return null;
  const checkIn = booking.rooms.map((room) => room.checkIn).sort().at(-1);
  if (!checkIn || checkIn > businessDate) return null;

  return checkIn === businessDate
    ? { kind: "due_today", label: "Bugün giriş", checkIn }
    : { kind: "overdue", label: "Gecikmiş giriş", checkIn };
};
