import { describe, expect, it } from "vitest";

import { getBusinessDate, getBusinessDayWindow, getCalendarDateInTimeZone } from "./business-date.js";

describe("business date", () => {
  it("keeps the previous operation date before the property cutoff", () => {
    expect(getBusinessDate(new Date("2026-09-05T00:30:00.000Z"), "Europe/Istanbul", "04:00:00")).toBe("2026-09-04");
  });

  it("moves to the calendar date at the property cutoff", () => {
    expect(getBusinessDate(new Date("2026-09-05T01:00:00.000Z"), "Europe/Istanbul", "04:00:00")).toBe("2026-09-05");
  });

  it("builds the exact UTC window for a property's business date", () => {
    const window = getBusinessDayWindow("2026-09-05", "Europe/Istanbul", "04:00:00");
    expect(window.start.toISOString()).toBe("2026-09-05T01:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-09-06T01:00:00.000Z");
  });

  it("respects daylight-saving changes between local business-day boundaries", () => {
    const window = getBusinessDayWindow("2026-03-08", "America/New_York", "00:00:00");
    expect(window.start.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });

  it("resolves the property's local calendar date", () => {
    expect(getCalendarDateInTimeZone(new Date("2026-09-07T22:30:00.000Z"), "Europe/Istanbul")).toBe("2026-09-08");
  });
});
