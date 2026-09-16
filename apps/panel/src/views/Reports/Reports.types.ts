export type OpenBalanceFilter = "all" | "receivable" | "credit";

export type ReportTab = "occupancy" | "source-performance" | "open-balances" | "tga-monthly";

export type OccupancyRangeDays = 7 | 14 | 30;

export type SourcePerformanceDateRange = {
  from: string;
  to: string;
};

export type OccupancyLevel = "unavailable" | "empty" | "low" | "balanced" | "high" | "nearly_full" | "full";

export type OccupancyTone = {
  label: string;
  description: string;
  card: string;
  badge: string;
  value: string;
  track: string;
  progress: string;
};
