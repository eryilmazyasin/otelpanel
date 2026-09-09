import type { UpcomingBookingSummary } from "@otelpanel/contracts";

type BookingArrivalRoom = {
  bookingId: string;
  checkIn: string;
};

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const getUpcomingBookingSummary = (
  bookingRooms: readonly BookingArrivalRoom[],
  businessDate: string,
): UpcomingBookingSummary => {
  const bookingArrivalDates = new Map<string, string>();
  bookingRooms.forEach((room) => {
    const currentArrivalDate = bookingArrivalDates.get(room.bookingId);
    if (!currentArrivalDate || room.checkIn > currentArrivalDate) bookingArrivalDates.set(room.bookingId, room.checkIn);
  });

  return {
    businessDate,
    days: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(businessDate, index);
      return {
        date,
        bookingCount: [...bookingArrivalDates.values()].filter((arrivalDate) => arrivalDate === date).length,
      };
    }),
  };
};
