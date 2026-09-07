import type { BookingOperation, BookingStatus } from "@otelpanel/contracts";

import { AppError } from "../lib/api-error.js";

const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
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
  if (targetStatus !== "checked_in" && targetStatus !== "no_show") return;

  const futureRoom = rooms.find((room) => room.checkIn > businessDate);
  if (!futureRoom) return;

  // No-show, planlanan giriş günü gelmeden envanteri serbest bırakacak şekilde kullanılamaz.
  throw new AppError(
    409,
    "CONFLICT",
    targetStatus === "checked_in"
      ? `Check-in, planlanan giriş tarihi olan ${futureRoom.checkIn} öncesinde yapılamaz.`
      : `Gelmedi işlemi, planlanan giriş tarihi olan ${futureRoom.checkIn} öncesinde yapılamaz.`,
  );
};

export const getBookingOperation = (
  status: BookingStatus,
  rooms: ReadonlyArray<{ checkIn: string; checkOut: string }>,
  businessDate: string,
): Pick<BookingOperation, "kind" | "scheduledDate"> | null => {
  if (status !== "confirmed" && status !== "checked_in") return null;

  // Rezervasyon seviyesindeki işlem tüm odaları etkilediği için görev tarihi en geç oda tarihine göre belirlenir.
  const scheduledDate = rooms
    .map((room) => status === "confirmed" ? room.checkIn : room.checkOut)
    .sort()
    .at(-1);
  if (!scheduledDate || scheduledDate > businessDate) return null;

  if (status === "confirmed") {
    return { kind: scheduledDate === businessDate ? "arrival_today" : "arrival_overdue", scheduledDate };
  }
  return { kind: scheduledDate === businessDate ? "departure_today" : "departure_overdue", scheduledDate };
};

export const assertGuestIdentitiesComplete = (
  guests: ReadonlyArray<{ firstName: string; lastName: string; identityCiphertext: string | null }>,
) => {
  const missingGuests = guests.filter((guest) => !guest.identityCiphertext);
  if (missingGuests.length === 0) return;

  const names = missingGuests.map((guest) => `${guest.firstName} ${guest.lastName}`).join(", ");
  throw new AppError(
    409,
    "CONFLICT",
    `Check-in için tüm konaklayanların kimlik veya pasaport numarası tamamlanmalıdır. Eksik: ${names}.`,
  );
};

export const calculateNights = (checkIn: string, checkOut: string) => {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
};
