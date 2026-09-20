export type SeasonalRateForQuote = {
  id: string;
  startsOn: string;
  endsOn: string;
  weekdayNightlyRateMinor: bigint;
  weekendNightlyRateMinor: bigint;
};

export type SeasonalRateQuote = {
  nightlyRateMinor: bigint;
  rateSource: "seasonal_rate" | "room_type_default";
  seasonalRateIds: string[];
};
