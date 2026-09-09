import type { BookingSource } from "@otelpanel/contracts";

export const bookingSourceLabels: Record<BookingSource, string> = {
  direct: "Doğrudan",
  phone: "Telefon",
  walk_in: "Walk-in",
  booking_com: "Booking.com",
  expedia: "Expedia",
  airbnb: "Airbnb",
  agency: "Acente",
  other: "Diğer",
};

export const bookingSourceOptions = (Object.entries(bookingSourceLabels) as Array<[BookingSource, string]>)
  .map(([value, label]) => ({ value, label }));

export const getBookingSourceLabel = (source: string) => bookingSourceLabels[source as BookingSource] ?? bookingSourceLabels.other;
