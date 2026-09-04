import type { BookingStatus } from "@otelpanel/contracts";

import { AppError } from "../lib/api-error.js";

const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
  tentative: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["checked_out"],
  checked_out: [],
  cancelled: [],
  no_show: [],
};

export const assertBookingTransition = (from: BookingStatus, to: BookingStatus) => {
  if (!transitions[from].includes(to)) {
    throw new AppError(409, "CONFLICT", `${from} durumundan ${to} durumuna geçilemez.`);
  }
};

export const calculateNights = (checkIn: string, checkOut: string) => {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
};
