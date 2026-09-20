import { describe, expect, it } from "vitest";

import { quoteSeasonalRate } from "./seasonal-rates.js";

describe("quoteSeasonalRate", () => {
  it("uses Friday and Saturday as weekend nights and rounds the average", () => {
    const quote = quoteSeasonalRate({
      from: "2026-09-03",
      to: "2026-09-07",
      defaultNightlyRateMinor: 10_000n,
      seasonalRates: [{
        id: "summer",
        startsOn: "2026-09-01",
        endsOn: "2026-09-10",
        weekdayNightlyRateMinor: 12_000n,
        weekendNightlyRateMinor: 15_000n,
      }],
    });

    expect(quote.nightlyRateMinor).toBe(13_500n);
    expect(quote.rateSource).toBe("seasonal_rate");
  });

  it("falls back to the room type default outside seasons", () => {
    expect(quoteSeasonalRate({
      from: "2026-10-01",
      to: "2026-10-03",
      defaultNightlyRateMinor: 10_000n,
      seasonalRates: [],
    })).toEqual({ nightlyRateMinor: 10_000n, rateSource: "room_type_default", seasonalRateIds: [] });
  });

  it("honors inclusive start and exclusive end dates", () => {
    const quote = quoteSeasonalRate({
      from: "2026-09-10",
      to: "2026-09-11",
      defaultNightlyRateMinor: 10_000n,
      seasonalRates: [{ id: "summer", startsOn: "2026-09-01", endsOn: "2026-09-10", weekdayNightlyRateMinor: 20_000n, weekendNightlyRateMinor: 30_000n }],
    });
    expect(quote.nightlyRateMinor).toBe(10_000n);
    expect(quote.rateSource).toBe("room_type_default");
  });
});
