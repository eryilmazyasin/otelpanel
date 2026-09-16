export type OpenBalanceFilter = "all" | "receivable" | "credit";

export type ReportTab = "occupancy" | "source-performance" | "open-balances" | "tga-monthly";

export type SourcePerformanceDateRange = {
  from: string;
  to: string;
};
