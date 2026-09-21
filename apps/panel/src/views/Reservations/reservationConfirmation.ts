import { differenceInCalendarDays } from "date-fns";

import type { ReservationConfirmationInput, ReservationConfirmationViewModel } from "./reservationConfirmation.types.js";

const statusLabels = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;

export const formatConfirmationDate = (date: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", year: "numeric", timeZone: timezone,
}).format(new Date(date.includes("T") ? date : `${date}T12:00:00`));

export const formatConfirmationDateTime = (date: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: timezone,
}).format(new Date(date)).replace(",", "");

export const formatConfirmationMoney = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(Number(amountMinor) / 100);

export const getReservationConfirmationViewModel = (input: ReservationConfirmationInput): ReservationConfirmationViewModel => {
  const statement = input.statement;
  const total = statement ? (BigInt(statement.totalChargesMinor) - BigInt(statement.totalAdjustmentsMinor)).toString() : "0";
  const netCollected = statement ? (BigInt(statement.totalPaymentsMinor) - BigInt(statement.totalRefundsMinor)).toString() : "0";
  const balance = statement?.balanceMinor ?? "0";
  const balanceValue = BigInt(balance);
  return {
    propertyName: input.propertyName,
    timezone: input.timezone,
    title: input.booking.status === "cancelled" ? "İptal edilmiş rezervasyon" : "Rezervasyon belgesi",
    statusLabel: statusLabels[input.booking.status],
    confirmationCode: input.booking.confirmationCode,
    generatedAt: input.generatedAt,
    currency: input.booking.currency,
    primaryGuestName: input.booking.primaryGuest ? `${input.booking.primaryGuest.firstName} ${input.booking.primaryGuest.lastName}` : null,
    guests: input.booking.guests.map((guest) => ({ name: `${guest.firstName} ${guest.lastName}`, occupancyLabel: guest.occupancyType === "adult" ? "Yetişkin" : "Çocuk" })),
    rooms: input.booking.rooms.map((room) => ({
      roomTypeName: room.roomTypeName ?? "Oda tipi belirtilmemiş",
      roomName: room.roomName,
      checkIn: room.checkIn,
      checkOut: room.checkOut,
      nights: differenceInCalendarDays(new Date(`${room.checkOut}T12:00:00`), new Date(`${room.checkIn}T12:00:00`)),
    })),
    finance: statement ? {
      total,
      netCollected,
      balance: (balanceValue < 0n ? -balanceValue : balanceValue).toString(),
      balanceLabel: balanceValue > 0n ? "Kalan" : balanceValue < 0n ? "Fazla ödeme" : "Kapandı",
    } : null,
  };
};
