import type { CustomerStayStatus } from "@otelpanel/contracts";

export const customerStatusInfo = {
  occupied: { label: "Konaklıyor", className: "border-cyan-200 bg-cyan-50 text-cyan-800" },
  upcoming: { label: "Yaklaşan", className: "border-indigo-200 bg-indigo-50 text-indigo-700" },
  past: { label: "Geçmiş", className: "border-slate-200 bg-slate-100 text-slate-600" },
} satisfies Record<Exclude<CustomerStayStatus, "all">, { label: string; className: string }>;

export const bookingStatusLabels = {
  tentative: "Opsiyon",
  confirmed: "Onaylandı",
  checked_in: "Konaklıyor",
  checked_out: "Çıkış yaptı",
  cancelled: "İptal",
  no_show: "Gelmedi",
} as const;
