import type { SourcePerformanceDateRange } from "./Reports.types.js";

export const getSourcePerformanceMonthRange = (businessDate: string): SourcePerformanceDateRange => {
  const from = `${businessDate.slice(0, 7)}-01`;
  const end = new Date(`${from}T12:00:00.000Z`);
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  return { from, to: end.toISOString().slice(0, 10) };
};

export const getSourcePerformanceRate = (count: number, bookingCount: number) => (
  bookingCount === 0 ? 0 : Math.round((count / bookingCount) * 1_000) / 10
);
