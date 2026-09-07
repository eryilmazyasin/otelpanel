import type { FolioStatement } from "@otelpanel/contracts";

import { folioChargeCategoryLabels } from "../Calendar/folioChargeCategory.js";
import { folioPaymentMethodLabels } from "../Calendar/folioPaymentMethod.js";

export const folioStatementStatusLabels: Record<FolioStatement["bookingStatus"], string> = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
};

export const formatStatementMoney = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
}).format(Number(amountMinor) / 100);

export const formatStatementDate = (date: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
}).format(new Date(`${date}T12:00:00`));

export const formatStatementDateTime = (date: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: timezone,
}).format(new Date(date)).replace(",", "");

export const getStatementEntryLabel = (entry: FolioStatement["entries"][number]) => {
  if (entry.type === "room_charge") return "Oda ücreti";
  if (entry.type === "extra") return entry.category && entry.category !== "room" ? `Ekstra · ${folioChargeCategoryLabels[entry.category]}` : "Ekstra ücret";
  if (entry.type === "payment") return `Tahsilat${entry.paymentMethod ? ` · ${folioPaymentMethodLabels[entry.paymentMethod]}` : ""}`;
  if (entry.type === "refund") return `Ödeme iadesi${entry.paymentMethod ? ` · ${folioPaymentMethodLabels[entry.paymentMethod]}` : ""}`;
  if (entry.type === "discount") return "İndirim";
  return "Ücret iptali";
};

export const getStatementEntrySign = (entry: FolioStatement["entries"][number]) => (
  entry.type === "payment" || entry.type === "discount" || entry.type === "reversal" ? "−" : "+"
);

export const getStatementBalanceLabel = (balanceMinor: string) => Number(balanceMinor) > 0
  ? "Kalan bakiye"
  : Number(balanceMinor) < 0 ? "Fazla ödeme" : "Bakiye";
