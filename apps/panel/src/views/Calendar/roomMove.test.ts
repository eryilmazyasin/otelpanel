import { describe, expect, it } from "vitest";

import { isComplimentaryUpgradeEligible } from "./roomMove.js";

describe("complimentary room upgrade", () => {
  const standard = { roomTypeId: "standard", defaultNightlyRateMinor: "250000" };

  it("accepts a different room type with a higher default rate", () => {
    expect(isComplimentaryUpgradeEligible(standard, { roomTypeId: "deluxe", defaultNightlyRateMinor: "350000" })).toBe(true);
  });

  it("rejects same-type, equal-rate, and lower-rate moves", () => {
    expect(isComplimentaryUpgradeEligible(standard, { roomTypeId: "standard", defaultNightlyRateMinor: "350000" })).toBe(false);
    expect(isComplimentaryUpgradeEligible(standard, { roomTypeId: "deluxe", defaultNightlyRateMinor: "250000" })).toBe(false);
    expect(isComplimentaryUpgradeEligible(standard, { roomTypeId: "economy", defaultNightlyRateMinor: "200000" })).toBe(false);
  });
});
