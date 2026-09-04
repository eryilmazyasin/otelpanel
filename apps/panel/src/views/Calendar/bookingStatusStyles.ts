import type { BookingStatus } from "@otelpanel/contracts";

export const bookingStatusStyles = {
  tentative: {
    tape: "border-amber-300 bg-amber-100 text-amber-900",
    dot: "bg-amber-400",
    roomBadge: "bg-amber-100 text-amber-800",
    roomCard: "border-l-amber-500 bg-amber-50/30",
  },
  confirmed: {
    tape: "border-indigo-300 bg-indigo-100 text-indigo-900",
    dot: "bg-indigo-400",
    roomBadge: "bg-indigo-100 text-indigo-700",
    roomCard: "border-l-indigo-500 bg-indigo-50/30",
  },
  checked_in: {
    tape: "border-cyan-400 bg-cyan-100 text-cyan-950",
    dot: "bg-cyan-500",
    roomBadge: "border border-cyan-200 bg-cyan-100 text-cyan-800",
    roomCard: "border-l-cyan-500 bg-cyan-50/50",
  },
  checked_out: {
    tape: "border-slate-300 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
    roomBadge: "bg-slate-100 text-slate-600",
    roomCard: "border-l-slate-400 bg-slate-50/30",
  },
  cancelled: {
    tape: "border-red-200 bg-red-50 text-red-500",
    dot: "bg-red-400",
    roomBadge: "bg-red-50 text-red-600",
    roomCard: "border-l-red-400 bg-red-50/30",
  },
  no_show: {
    tape: "border-violet-200 bg-violet-50 text-violet-700",
    dot: "bg-violet-400",
    roomBadge: "bg-violet-50 text-violet-700",
    roomCard: "border-l-violet-400 bg-violet-50/30",
  },
} satisfies Record<BookingStatus, { tape: string; dot: string; roomBadge: string; roomCard: string }>;
