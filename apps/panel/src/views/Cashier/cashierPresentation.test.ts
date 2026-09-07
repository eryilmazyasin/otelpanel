import { describe, expect, it } from "vitest";

import { formatCashierBusinessDate, formatCashierBusinessWindow, formatCashierMoney, formatCashierMovementTime, getCashierBusinessDayStatus, resolveCashierBusinessDayCutoff } from "./cashierPresentation.js";

describe("cashier presentation", () => {
  it("formats money in the property's currency", () => {
    expect(formatCashierMoney("125050", "TRY")).toBe("₺1.250,50");
    expect(formatCashierMoney("-5000", "TRY")).toBe("-₺50,00");
  });

  it("formats a business date without timezone drift", () => {
    expect(formatCashierBusinessDate("2026-09-08")).toBe("8 Eylül 2026");
    expect(formatCashierBusinessWindow("2026-09-08", "04:00:00")).toBe("8 Eylül 04:00 – 9 Eylül 04:00");
    expect(formatCashierMovementTime("2026-09-08T12:30:00.000Z", "Europe/Istanbul")).toBe("15:30");
  });

  it("marks only the current business day as active", () => {
    expect(getCashierBusinessDayStatus("2026-09-08", "2026-09-08")).toBe("active");
    expect(getCashierBusinessDayStatus("2026-09-07", "2026-09-08")).toBe("completed");
  });

  it("prefers the selected day's recorded cutoff over the current property setting", () => {
    expect(resolveCashierBusinessDayCutoff("04:00:00", "01:48:00")).toBe("04:00:00");
    expect(resolveCashierBusinessDayCutoff(undefined, "01:48:00")).toBe("01:48:00");
  });
});
