import type { CustomerStayStatus } from "@otelpanel/contracts";

export const customerStatusInfo = {
  occupied: { label: "Konaklıyor", className: "border-teal-200 bg-teal-50 text-teal-800" },
  upcoming: { label: "Yaklaşan", className: "border-violet-200 bg-violet-50 text-violet-700" },
  past: { label: "Geçmiş", className: "border-slate-200 bg-slate-100 text-slate-600" },
  new: { label: "Yeni", className: "border-teal-200 bg-teal-50 text-teal-700" },
  archived: { label: "Arşivlendi", className: "border-stone-200 bg-stone-100 text-stone-600" },
} satisfies Record<Exclude<CustomerStayStatus, "all">, { label: string; className: string }>;

export const bookingStatusLabels = {
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;
