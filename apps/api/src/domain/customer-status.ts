import type { CustomerStayStatus } from "@otelpanel/contracts";

import type { CustomerBookingSummary } from "../routes/customers.types.js";

export const getCustomerStatus = (
  customerBookings: CustomerBookingSummary[],
  businessDate: string,
): Exclude<CustomerStayStatus, "all"> => {
  if (customerBookings.some((booking) => booking.status === "checked_in")) return "occupied";
  if (customerBookings.some((booking) => ["tentative", "confirmed"].includes(booking.status) && booking.checkOut > businessDate)) return "upcoming";
  return "past";
};

export const getRelevantBooking = (
  customerBookings: CustomerBookingSummary[],
  status: Exclude<CustomerStayStatus, "all">,
) => {
  if (status === "occupied") return customerBookings.find((booking) => booking.status === "checked_in") ?? null;
  if (status === "upcoming") {
    return [...customerBookings]
      .filter((booking) => booking.status === "tentative" || booking.status === "confirmed")
      .sort((left, right) => left.checkIn.localeCompare(right.checkIn))[0] ?? null;
  }
  return customerBookings.find((booking) => booking.status === "checked_out") ?? customerBookings[0] ?? null;
};
