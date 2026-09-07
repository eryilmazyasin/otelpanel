import type { PaymentMethod } from "@otelpanel/contracts";

export const cashierPaymentMethodLabels: Record<PaymentMethod, string> = {
  cash: "Nakit",
  credit_card: "Kredi / banka kartı",
  bank_transfer: "Banka havalesi",
  other: "Diğer",
};

export const formatCashierMoney = (amountMinor: string, currency: string) => new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency,
}).format(Number(amountMinor) / 100);

export const formatCashierBusinessDate = (date: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date(`${date}T12:00:00`));

export const formatCashierBusinessWindow = (date: string, cutoff: string) => {
  const start = new Date(`${date}T12:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const dateFormatter = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });
  const time = cutoff.slice(0, 5);
  return `${dateFormatter.format(start)} ${time} – ${dateFormatter.format(end)} ${time}`;
};

export const formatCashierMovementTime = (createdAt: string, timezone: string) => new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: timezone,
}).format(new Date(createdAt));

export const getCashierBusinessDayStatus = (businessDate: string, currentBusinessDate: string) => (
  businessDate === currentBusinessDate ? "active" : "completed"
);

export const resolveCashierBusinessDayCutoff = (summaryCutoff: string | undefined, currentPropertyCutoff: string) => (
  summaryCutoff ?? currentPropertyCutoff
);
