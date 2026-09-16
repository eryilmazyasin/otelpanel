import type { BookingStatus } from "@otelpanel/contracts";

export const cancelledBookingStyles = {
  panel: "border-rose-200 bg-rose-50",
  text: "text-rose-700",
  strongText: "text-rose-950",
  badge: "bg-rose-50 text-rose-700",
  card: "border-l-rose-400 bg-rose-50/30",
} as const;

export const bookingStatusStyles = {
  confirmed: {
    label: "Onaylandı",
    compactLabel: "Onaylı",
    tape: "border-violet-300 bg-violet-100 text-violet-950",
    dot: "bg-violet-500",
    dotRing: "ring-violet-100",
    roomBadge: "bg-indigo-100 text-indigo-700",
    roomCard: "border-l-violet-500 bg-violet-50/40",
  },
  checked_in: {
    label: "Konaklıyor",
    compactLabel: "Konaklıyor",
    tape: "border-teal-300 bg-teal-50 text-teal-950",
    dot: "bg-teal-500",
    dotRing: "ring-teal-100",
    roomBadge: "border border-cyan-200 bg-cyan-100 text-cyan-800",
    roomCard: "border-l-teal-500 bg-teal-50/50",
  },
  checked_out: {
    label: "Çıkış yaptı",
    compactLabel: "Çıkış",
    tape: "border-orange-400 bg-orange-100 text-orange-950",
    dot: "bg-orange-600",
    dotRing: "ring-orange-100",
    roomBadge: "bg-slate-100 text-slate-600",
    roomCard: "border-l-slate-400 bg-slate-50/30",
  },
  cancelled: {
    label: "İptal",
    compactLabel: "İptal",
    tape: "border-rose-200 bg-rose-50 text-rose-700",
    dot: "bg-rose-400",
    dotRing: "ring-rose-100",
    roomBadge: cancelledBookingStyles.badge,
    roomCard: cancelledBookingStyles.card,
  },
  no_show: {
    label: "Aksiyon gerekli",
    compactLabel: "Aksiyon",
    tape: "border-orange-300 bg-orange-100 text-orange-900",
    dot: "bg-orange-600",
    dotRing: "ring-orange-100",
    roomBadge: "bg-orange-100 text-orange-800",
    roomCard: "border-l-orange-500 bg-orange-50/40",
  },
} satisfies Record<BookingStatus, { label: string; compactLabel: string; tape: string; dot: string; dotRing: string; roomBadge: string; roomCard: string }>;

export const outOfServiceStyles = {
  label: "Satış dışı",
  compactLabel: "Kapalı",
  tape: "border-slate-500 bg-[repeating-linear-gradient(135deg,#f8fafc_0,#f8fafc_8px,#e2e8f0_8px,#e2e8f0_10px)] text-slate-800",
  dot: "bg-slate-600",
  dotRing: "ring-slate-200",
} as const;
