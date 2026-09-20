import type { BookingRateSource, BookingRoomPricing, ResolveBookingRoomPricingInput } from "./booking-pricing.types.js";

export const normalizeRateSource = (rateSource: string): BookingRateSource => (
  rateSource === "room_type_default" || rateSource === "seasonal_rate" || rateSource === "manual_override" ? rateSource : "legacy"
);

export const resolveBookingRoomPricing = ({
  nightlyRateMinor,
  currentDefaultRateMinor,
  previous,
  suggestedRateMinor,
  suggestedRateSource,
}: ResolveBookingRoomPricingInput): BookingRoomPricing => {
  // Unchanged prices keep their original snapshot so later room-type price changes never rewrite history.
  if (previous && previous.nightlyRateMinor === nightlyRateMinor) {
    return {
      baseNightlyRateMinor: previous.baseNightlyRateMinor,
      rateSource: normalizeRateSource(previous.rateSource),
    };
  }

  return {
    baseNightlyRateMinor: currentDefaultRateMinor,
    rateSource: suggestedRateMinor !== undefined && nightlyRateMinor === suggestedRateMinor
      ? suggestedRateSource ?? "seasonal_rate"
      : nightlyRateMinor === currentDefaultRateMinor ? "room_type_default" : "manual_override",
  };
};
