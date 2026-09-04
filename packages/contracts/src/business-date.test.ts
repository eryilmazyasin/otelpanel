import { describe, expect, it } from "vitest";

import { getBusinessDate } from "./business-date.js";

describe("business date", () => {
  it("keeps the previous operation date before the property cutoff", () => {
    expect(getBusinessDate(new Date("2026-09-05T00:30:00.000Z"), "Europe/Istanbul", "04:00:00")).toBe("2026-09-04");
  });

  it("moves to the calendar date at the property cutoff", () => {
    expect(getBusinessDate(new Date("2026-09-05T01:00:00.000Z"), "Europe/Istanbul", "04:00:00")).toBe("2026-09-05");
  });
});
