import type { CancellationReason } from "@otelpanel/contracts";

export const cancellationReasonLabels = {
  guest_request: "Misafir talebi",
  duplicate: "Mükerrer rezervasyon",
  payment_failed: "Ödeme alınamadı",
  date_change: "Tarih veya plan değişikliği",
  other: "Diğer",
} satisfies Record<CancellationReason, string>;

export const cancellationReasonOptions = Object.entries(cancellationReasonLabels).map(([value, label]) => ({
  value,
  label,
}));
