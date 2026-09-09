import type { UpcomingBookingSummary } from "@otelpanel/contracts";

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const getUpcomingBookingSummary = (
  arrivalDates: readonly string[],
  businessDate: string,
): UpcomingBookingSummary => ({
  businessDate,
  days: Array.from({ length: 7 }, (_, index) => {
    const date = addDays(businessDate, index);
    return {
      date,
      bookingCount: arrivalDates.filter((arrivalDate) => arrivalDate === date).length,
    };
  }),
});
