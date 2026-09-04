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

export const assertBookingActionDate = (
  targetStatus: BookingStatus,
  rooms: ReadonlyArray<{ checkIn: string }>,
  businessDate: string,
) => {
  // checked_in durumu gerçek konaklamayı kanıtlar; erken ayrılış planlanan tarihten bağımsız olarak mümkün olmalıdır.
  if (targetStatus !== "checked_in") return;

  const futureRoom = rooms.find((room) => room.checkIn > businessDate);
  if (!futureRoom) return;

  throw new AppError(
    409,
    "CONFLICT",
    `Check-in, planlanan giriş tarihi olan ${futureRoom.checkIn} öncesinde yapılamaz.`,
  );
};

export const calculateNights = (checkIn: string, checkOut: string) => {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
};
