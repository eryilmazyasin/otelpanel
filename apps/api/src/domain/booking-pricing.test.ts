import { describe, expect, it } from "vitest";

import { resolveBookingRoomPricing } from "./booking-pricing.js";

describe("booking room pricing", () => {
  it("marks the room-type price as the default source", () => {
    expect(resolveBookingRoomPricing({ nightlyRateMinor: 250000n, currentDefaultRateMinor: 250000n })).toEqual({
      baseNightlyRateMinor: 250000n,
      rateSource: "room_type_default",
    });
  });

  it("keeps the current default as a snapshot for a manual price", () => {
    expect(resolveBookingRoomPricing({ nightlyRateMinor: 225000n, currentDefaultRateMinor: 250000n })).toEqual({
      baseNightlyRateMinor: 250000n,
      rateSource: "manual_override",
    });
  });

  it("preserves historical pricing metadata when the applied price did not change", () => {
    expect(resolveBookingRoomPricing({
      nightlyRateMinor: 200000n,
      currentDefaultRateMinor: 300000n,
      previous: {
        nightlyRateMinor: 200000n,
        baseNightlyRateMinor: 240000n,
        rateSource: "legacy",
      },
    })).toEqual({
      baseNightlyRateMinor: 240000n,
      rateSource: "legacy",
    });
  });
});
