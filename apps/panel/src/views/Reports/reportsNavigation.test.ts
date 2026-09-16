import { describe, expect, it } from "vitest";

import { getReportTabFromHash } from "./reportsNavigation.js";

describe("reports navigation", () => {
  it("maps supported deep links to their report tab", () => {
    expect(getReportTabFromHash("#source-performance")).toBe("source-performance");
    expect(getReportTabFromHash("#open-balances")).toBe("open-balances");
    expect(getReportTabFromHash("#tga-monthly")).toBe("tga-monthly");
  });

  it("falls back to occupancy for an empty or unknown hash", () => {
    expect(getReportTabFromHash("")).toBe("occupancy");
    expect(getReportTabFromHash("#unknown")).toBe("occupancy");
  });
});
