import { describe, expect, it } from "vitest";

import { getSourcePerformanceMonthRange, getSourcePerformanceRate } from "./sourcePerformancePresentation.js";

describe("source performance presentation", () => {
  it("uses the full business-date month as the default range", () => {
    expect(getSourcePerformanceMonthRange("2026-09-09")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
    expect(getSourcePerformanceMonthRange("2028-02-15")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("formats count shares with one decimal and handles empty totals", () => {
    expect(getSourcePerformanceRate(1, 3)).toBe(33.3);
    expect(getSourcePerformanceRate(0, 0)).toBe(0);
  });
});
