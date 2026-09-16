import type { OccupancyForecastDay } from "@otelpanel/contracts";

import type { OccupancyLevel, OccupancyTone } from "./Reports.types.js";

const occupancyTones = {
  unavailable: {
    label: "Satış yok",
    description: "Satılabilir oda bulunmuyor",
    card: "border-slate-300 bg-slate-100/80",
    badge: "bg-slate-200 text-slate-700",
    value: "text-slate-700",
    track: "bg-slate-200",
    progress: "bg-slate-500",
  },
  empty: {
    label: "Boş",
    description: "Henüz rezervasyon yok",
    card: "border-sky-200 bg-gradient-to-br from-sky-50 to-white",
    badge: "bg-sky-100 text-sky-700",
    value: "text-sky-950",
    track: "bg-sky-100",
    progress: "bg-sky-400",
  },
  low: {
    label: "Düşük",
    description: "Kapasitenin çoğu müsait",
    card: "border-blue-200 bg-gradient-to-br from-blue-50 to-white",
    badge: "bg-blue-100 text-blue-700",
    value: "text-blue-950",
    track: "bg-blue-100",
    progress: "bg-blue-500",
  },
  balanced: {
    label: "Dengeli",
    description: "Talep orta seviyede",
    card: "border-teal-200 bg-gradient-to-br from-teal-50 to-white",
    badge: "bg-teal-100 text-teal-700",
    value: "text-teal-950",
    track: "bg-teal-100",
    progress: "bg-teal-500",
  },
  high: {
    label: "Yüksek",
    description: "Müsaitlik azalıyor",
    card: "border-amber-200 bg-gradient-to-br from-amber-50 to-white",
    badge: "bg-amber-100 text-amber-800",
    value: "text-amber-950",
    track: "bg-amber-100",
    progress: "bg-amber-500",
  },
  nearly_full: {
    label: "Dolmak üzere",
    description: "Son odalar müsait",
    card: "border-orange-300 bg-gradient-to-br from-orange-50 to-white",
    badge: "bg-orange-100 text-orange-800",
    value: "text-orange-950",
    track: "bg-orange-100",
    progress: "bg-orange-500",
  },
  full: {
    label: "Dolu",
    description: "Satılabilir oda kalmadı",
    card: "border-rose-300 bg-gradient-to-br from-rose-50 to-white",
    badge: "bg-rose-100 text-rose-800",
    value: "text-rose-950",
    track: "bg-rose-100",
    progress: "bg-rose-500",
  },
} satisfies Record<OccupancyLevel, OccupancyTone>;

export const getOccupancyTone = (occupancyRate: number, sellableRooms: number) => {
  if (sellableRooms === 0) return occupancyTones.unavailable;
  if (occupancyRate === 0) return occupancyTones.empty;
  if (occupancyRate < 40) return occupancyTones.low;
  if (occupancyRate < 70) return occupancyTones.balanced;
  if (occupancyRate < 90) return occupancyTones.high;
  if (occupancyRate < 100) return occupancyTones.nearly_full;
  return occupancyTones.full;
};

export const getOccupancyForecastSummary = (days: OccupancyForecastDay[]) => {
  const totalSellableRoomNights = days.reduce((total, day) => total + day.sellableRooms, 0);
  const totalReservedRoomNights = days.reduce((total, day) => total + day.reservedRooms, 0);
  const totalAvailableRoomNights = days.reduce((total, day) => total + day.availableRooms, 0);
  const averageRate = totalSellableRoomNights === 0 ? 0 : Math.round((totalReservedRoomNights / totalSellableRoomNights) * 1_000) / 10;
  const busiestDay = days.reduce<OccupancyForecastDay | null>((current, day) => !current || day.occupancyRate > current.occupancyRate ? day : current, null);

  return { averageRate, busiestDay, totalAvailableRoomNights, totalReservedRoomNights, totalSellableRoomNights };
};
