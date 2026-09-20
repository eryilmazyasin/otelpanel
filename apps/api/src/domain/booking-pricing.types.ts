export type BookingRateSource = "room_type_default" | "seasonal_rate" | "manual_override" | "legacy";

export type PreviousBookingRoomPricing = {
  nightlyRateMinor: bigint;
  baseNightlyRateMinor: bigint;
  rateSource: string;
};

export type ResolveBookingRoomPricingInput = {
  nightlyRateMinor: bigint;
  currentDefaultRateMinor: bigint;
  previous?: PreviousBookingRoomPricing;
  suggestedRateMinor?: bigint;
  suggestedRateSource?: "seasonal_rate" | "room_type_default";
};

export type BookingRoomPricing = {
  baseNightlyRateMinor: bigint;
  rateSource: BookingRateSource;
};
