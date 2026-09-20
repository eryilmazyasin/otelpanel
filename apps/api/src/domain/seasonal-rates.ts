import type { SeasonalRateForQuote, SeasonalRateQuote } from "./seasonal-rates.types.js";

const addDays = (isoDate: string, days: number) => {
  const value = new Date(`${isoDate}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const isWeekendNight = (isoDate: string) => {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 5 || day === 6;
};

const roundMinorAverage = (total: bigint, nights: number) => {
  const divisor = BigInt(nights);
  const quotient = total / divisor;
  const remainder = total % divisor;
  return remainder * 2n >= divisor ? quotient + 1n : quotient;
};

export const quoteSeasonalRate = ({
  from,
  to,
  defaultNightlyRateMinor,
  seasonalRates,
}: {
  from: string;
  to: string;
  defaultNightlyRateMinor: bigint;
  seasonalRates: SeasonalRateForQuote[];
}): SeasonalRateQuote => {
  let date = from;
  let nights = 0;
  let total = 0n;
  const seasonalRateIds = new Set<string>();

  while (date < to) {
    const seasonalRate = seasonalRates.find((rate) => rate.startsOn <= date && date < rate.endsOn);
    const nightlyRate = seasonalRate
      ? isWeekendNight(date) ? seasonalRate.weekendNightlyRateMinor : seasonalRate.weekdayNightlyRateMinor
      : defaultNightlyRateMinor;
    total += nightlyRate;
    nights += 1;
    if (seasonalRate) seasonalRateIds.add(seasonalRate.id);
    date = addDays(date, 1);
  }

  const nightlyRateMinor = roundMinorAverage(total, nights);
  return {
    nightlyRateMinor,
    rateSource: seasonalRateIds.size > 0 ? "seasonal_rate" : "room_type_default",
    seasonalRateIds: [...seasonalRateIds],
  };
};
