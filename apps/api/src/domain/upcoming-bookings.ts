import type { BookingStatus, UpcomingBookingSummary } from "@otelpanel/contracts";

type BookingSummaryRoom = {
  bookingId: string;
  bookingStatus: BookingStatus;
  checkIn: string;
  checkOut: string;
};

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const getUpcomingBookingSummary = (
  bookingRooms: readonly BookingSummaryRoom[],
  businessDate: string,
): UpcomingBookingSummary => {
  const bookingArrivalDates = new Map<string, string>();
  bookingRooms.filter((room) => room.bookingStatus === "confirmed").forEach((room) => {
    const currentArrivalDate = bookingArrivalDates.get(room.bookingId);
    if (!currentArrivalDate || room.checkIn > currentArrivalDate) bookingArrivalDates.set(room.bookingId, room.checkIn);
  });

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(businessDate, index);
    const departingRooms = bookingRooms.filter((room) => room.checkOut === date);
    return {
      date,
      bookingCount: [...bookingArrivalDates.values()].filter((arrivalDate) => arrivalDate === date).length,
      departureRoomCount: departingRooms.length,
      departureBookingCount: new Set(departingRooms.map((room) => room.bookingId)).size,
    };
  });
  const departureDates = new Set(days.map((day) => day.date));

  return {
    businessDate,
    days,
    sevenDayDepartureBookingCount: new Set(
      bookingRooms.filter((room) => departureDates.has(room.checkOut)).map((room) => room.bookingId),
    ).size,
  };
};
