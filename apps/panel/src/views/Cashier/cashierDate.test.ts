import { describe, expect, it } from "vitest";

import { isValidCashierBusinessDate, resolveCashierBusinessDate, shiftCashierBusinessDate } from "./cashierDate.js";

describe("cashier business date", () => {
  it("accepts real ISO dates and rejects malformed calendar dates", () => {
    expect(isValidCashierBusinessDate("2026-09-08")).toBe(true);
    expect(isValidCashierBusinessDate("2026-02-30")).toBe(false);
    expect(isValidCashierBusinessDate("08.09.2026")).toBe(false);
  });

  it("falls back to the current business date for invalid or future parameters", () => {
    expect(resolveCashierBusinessDate("2026-09-07", "2026-09-08")).toBe("2026-09-07");
    expect(resolveCashierBusinessDate("2026-09-09", "2026-09-08")).toBe("2026-09-08");
    expect(resolveCashierBusinessDate(null, "2026-09-08")).toBe("2026-09-08");
  });

  it("moves between calendar dates without local timezone drift", () => {
    expect(shiftCashierBusinessDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftCashierBusinessDate("2026-12-31", 1)).toBe("2027-01-01");
  });
});
