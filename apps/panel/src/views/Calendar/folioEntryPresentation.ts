import type { FolioEntry } from "../../types.js";
import { folioChargeCategoryLabels } from "./folioChargeCategory.js";
import { folioPaymentMethodLabels } from "./folioPaymentMethod.js";

const folioEntryTypeLabels: Record<FolioEntry["type"], string> = {
  room_charge: "Oda ücreti",
  extra: "Ekstra ücret",
  discount: "İndirim",
  payment: "Tahsilat",
  refund: "İade",
  reversal: "Ücret iptali",
};

export const formatFolioEntryDateTime = (createdAt: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: timezone,
}).format(new Date(createdAt)).replace(",", "");

export const getFolioEntryKindLabel = (entry: FolioEntry) => {
  if ((entry.type === "payment" || entry.type === "refund") && entry.paymentMethod) {
    return `${folioEntryTypeLabels[entry.type]} · ${folioPaymentMethodLabels[entry.paymentMethod]}`;
  }
  if (entry.type === "extra" && entry.category) {
    return entry.category === "room" ? "Oda ücreti" : `${folioEntryTypeLabels.extra} · ${folioChargeCategoryLabels[entry.category]}`;
  }
  return folioEntryTypeLabels[entry.type];
};

export const getReversedEntryDescription = (entry: FolioEntry, entries: FolioEntry[]) => {
  if (!entry.reversesEntryId) return null;
  return entries.find((candidate) => candidate.id === entry.reversesEntryId)?.description ?? null;
};

export const getFolioEntryAuditLabel = (entry: FolioEntry, entries: FolioEntry[], timezone: string) => {
  const reversedEntryDescription = getReversedEntryDescription(entry, entries);
  return [
    getFolioEntryKindLabel(entry),
    formatFolioEntryDateTime(entry.createdAt, timezone),
    entry.createdByName,
    reversedEntryDescription ? `İptal edilen: ${reversedEntryDescription}` : null,
  ].filter(Boolean).join(" · ");
};
