import { format } from "date-fns";
import { tr } from "date-fns/locale";

import type { ReservationShareInput, ReservationShareLinks } from "./reservationShare.types.js";

const statusLabels = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal edildi",
  no_show: "Gelmedi",
} as const;

const formatShareDate = (date: string) => format(new Date(`${date}T12:00:00`), "d MMM yyyy", { locale: tr });

export const getReservationShareLinks = (input: ReservationShareInput): ReservationShareLinks => {
  const roomLines = input.rooms.map((room) => `${room.roomTypeName ?? "Oda tipi belirtilmemiş"} · Oda ${room.roomName} · ${formatShareDate(room.checkIn)} - ${formatShareDate(room.checkOut)}`);
  const message = [
    input.propertyName,
    `Misafir: ${input.primaryGuestName}`,
    `Rezervasyon kodu: ${input.confirmationCode}`,
    `Durum: ${statusLabels[input.status]}`,
    ...roomLines,
  ].join("\n");
  const subject = `Rezervasyon belgesi - ${input.confirmationCode}`;
  const emailRecipient = input.primaryGuestEmail?.trim() ?? "";
  const emailUrl = `mailto:${encodeURIComponent(emailRecipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;

  return {
    message,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
    emailUrl,
  };
};
