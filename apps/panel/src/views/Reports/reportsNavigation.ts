import type { ReportTab } from "./Reports.types.js";

const reportTabs = new Set<ReportTab>(["occupancy", "source-performance", "open-balances", "tga-monthly"]);

export const getReportTabFromHash = (hash: string): ReportTab => {
  const value = hash.replace(/^#/, "") as ReportTab;
  return reportTabs.has(value) ? value : "occupancy";
};
