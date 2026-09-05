export type BookingRateSource = "room_type_default" | "manual_override" | "legacy";

export type PreviousBookingRoomPricing = {
  nightlyRateMinor: bigint;
  baseNightlyRateMinor: bigint;
  rateSource: string;
};

export type ResolveBookingRoomPricingInput = {
  nightlyRateMinor: bigint;
  currentDefaultRateMinor: bigint;
  previous?: PreviousBookingRoomPricing;
};

export type BookingRoomPricing = {
  baseNightlyRateMinor: bigint;
  rateSource: BookingRateSource;
};
