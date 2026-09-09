import { format } from "date-fns";
import { tr } from "date-fns/locale";

import type { BookingHistoryEntry, CancellationReason, RoomMoveReason } from "@otelpanel/contracts";

import { cancellationReasonLabels } from "./cancellationReason.js";
import { folioChargeCategoryLabels } from "./folioChargeCategory.js";
import { folioPaymentMethodLabels } from "./folioPaymentMethod.js";

const roomMoveReasonLabels: Record<RoomMoveReason, string> = {
  guest_request: "Misafir talebi",
  maintenance: "Bakım ihtiyacı",
  room_issue: "Oda sorunu",
  operational: "Operasyonel neden",
  complimentary_upgrade: "Ücretsiz upgrade",
  other: "Diğer",
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const getString = (record: Record<string, unknown>, key: string) => typeof record[key] === "string" ? record[key] : null;

const getNumber = (record: Record<string, unknown>, key: string) => typeof record[key] === "number" ? record[key] : null;

const getRooms = (metadata: Record<string, unknown>) => Array.isArray(metadata.rooms)
  ? metadata.rooms.filter(isRecord)
  : [];

const formatStayDate = (value: string | null) => value
  ? format(new Date(`${value}T12:00:00`), "d MMM yyyy", { locale: tr })
  : null;

const formatMoney = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(Number(amountMinor) / 100);

export const formatBookingHistoryDateTime = (createdAt: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: timezone,
}).format(new Date(createdAt)).replace(",", "");

export const getBookingHistoryPresentation = (entry: BookingHistoryEntry, currency: string) => {
  const metadata = entry.metadata;

  switch (entry.action) {
    case "booking.created":
      return { title: "Rezervasyon oluşturuldu", description: null };
    case "booking.updated": {
      const stayChanged = Array.isArray(metadata.previousRooms) || Array.isArray(metadata.updatedRooms);
      const guestChanged = metadata.guestDetailsChanged === true;
      return {
        title: "Rezervasyon bilgileri güncellendi",
        description: stayChanged && guestChanged
          ? "Konaklama ve misafir bilgileri değiştirildi."
          : stayChanged
            ? "Oda, tarih veya fiyat bilgileri değiştirildi."
            : guestChanged
              ? "Misafir veya resepsiyon notu bilgileri değiştirildi."
              : "Resepsiyon notu güncellendi.",
      };
    }
    case "booking.checked_in":
      return { title: "Check-in tamamlandı", description: null };
    case "booking.checked_out":
      return { title: "Check-out tamamlandı", description: null };
    case "booking.cancelled": {
      const reason = getString(metadata, "cancellationReason") as CancellationReason | null;
      return { title: "Rezervasyon iptal edildi", description: reason && reason in cancellationReasonLabels ? `Neden: ${cancellationReasonLabels[reason]}` : null };
    }
    case "booking.no_show":
      return { title: "Gelmedi olarak işaretlendi", description: null };
    case "booking.room_moved": {
      const previousRoomName = getString(metadata, "previousRoomName");
      const roomName = getString(metadata, "roomName");
      const previousRoomTypeName = getString(metadata, "previousRoomTypeName");
      const roomTypeName = getString(metadata, "roomTypeName");
      const reason = getString(metadata, "reason") as RoomMoveReason | null;
      const note = getString(metadata, "note");
      const previousRoom = previousRoomName ? `Oda ${previousRoomName}${previousRoomTypeName ? ` (${previousRoomTypeName})` : ""}` : null;
      const nextRoom = roomName ? `Oda ${roomName}${roomTypeName ? ` (${roomTypeName})` : ""}` : null;
      const move = previousRoom && nextRoom ? `${previousRoom} → ${nextRoom}` : null;
      const reasonLabel = reason && reason in roomMoveReasonLabels ? roomMoveReasonLabels[reason] : null;
      return { title: "Oda değiştirildi", description: [move, reasonLabel, note].filter(Boolean).join(" · ") || null };
    }
    case "booking.stay_extended": {
      const rooms = getRooms(metadata).map((room) => {
        const roomName = getString(room, "roomName");
        const addedNightCount = getNumber(room, "addedNightCount");
        const checkOut = formatStayDate(getString(room, "checkOut"));
        return [roomName ? `Oda ${roomName}` : null, addedNightCount !== null ? `${addedNightCount} ek gece` : null, checkOut ? `Yeni çıkış ${checkOut}` : null].filter(Boolean).join(" · ");
      }).filter(Boolean);
      const addedChargeMinor = getString(metadata, "addedChargeMinor");
      if (addedChargeMinor) rooms.push(`Ek ücret ${formatMoney(addedChargeMinor, currency)}`);
      return { title: "Konaklama uzatıldı", description: rooms.join(" / ") || null };
    }
    case "booking.stay_shortened": {
      const rooms = getRooms(metadata).map((room) => {
        const roomName = getString(room, "roomName");
        const removedNightCount = getNumber(room, "removedNightCount");
        const checkOut = formatStayDate(getString(room, "checkOut"));
        return [roomName ? `Oda ${roomName}` : null, removedNightCount !== null ? `${removedNightCount} gece kısaltıldı` : null, checkOut ? `Yeni çıkış ${checkOut}` : null].filter(Boolean).join(" · ");
      }).filter(Boolean);
      rooms.push(metadata.folioAdjustment === "remove_unused_nights" ? "Kullanılmayan gece ücreti folyodan düşüldü" : "Mevcut ücret korundu");
      return { title: "Konaklama kısaltıldı", description: rooms.join(" / ") };
    }
    case "folio.extra_added": {
      const amountMinor = getString(metadata, "amountMinor");
      const description = getString(metadata, "description");
      const category = getString(metadata, "category") as keyof typeof folioChargeCategoryLabels | null;
      const categoryLabel = category && category in folioChargeCategoryLabels ? folioChargeCategoryLabels[category] : null;
      return {
        title: "Ekstra ücret eklendi",
        description: [amountMinor ? formatMoney(amountMinor, currency) : null, categoryLabel, description].filter(Boolean).join(" · ") || null,
      };
    }
    case "folio.payment_added":
    case "folio.refund_added": {
      const amountMinor = getString(metadata, "amountMinor");
      const description = getString(metadata, "description");
      const paymentMethod = getString(metadata, "paymentMethod") as keyof typeof folioPaymentMethodLabels | null;
      const methodLabel = paymentMethod && paymentMethod in folioPaymentMethodLabels ? folioPaymentMethodLabels[paymentMethod] : null;
      const defaultDescription = entry.action === "folio.payment_added" ? "Tahsilat" : null;
      return {
        title: entry.action === "folio.payment_added" ? "Tahsilat alındı" : "Ödeme iadesi yapıldı",
        description: [amountMinor ? formatMoney(amountMinor, currency) : null, methodLabel, description !== defaultDescription ? description : null].filter(Boolean).join(" · ") || null,
      };
    }
    case "folio.entry_reversed": {
      const amountMinor = getString(metadata, "amountMinor");
      const reversedDescription = getString(metadata, "reversedDescription");
      const reason = getString(metadata, "reason");
      return {
        title: "Ekstra ücret iptal edildi",
        description: [reversedDescription ? `İptal edilen: ${reversedDescription}` : null, amountMinor ? formatMoney(amountMinor, currency) : null, reason ? `Neden: ${reason}` : null].filter(Boolean).join(" · ") || null,
      };
    }
  }
};
