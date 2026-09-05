import type { CustomerStayStatus } from "@otelpanel/contracts";

import type { CustomerBookingSummary } from "../routes/customers.types.js";

export const getCustomerStatus = (
  customerBookings: CustomerBookingSummary[],
  businessDate: string,
): Exclude<CustomerStayStatus, "all" | "archived"> => {
  if (customerBookings.some((booking) => booking.status === "checked_in")) return "occupied";
  if (customerBookings.some((booking) => booking.status === "confirmed" && booking.checkOut > businessDate)) return "upcoming";
  if (customerBookings.some((booking) => booking.status === "checked_out")) return "past";
  return "new";
};

export const getRelevantBooking = (
  customerBookings: CustomerBookingSummary[],
  status: Exclude<CustomerStayStatus, "all" | "archived">,
) => {
  if (status === "occupied") return customerBookings.find((booking) => booking.status === "checked_in") ?? null;
  if (status === "upcoming") {
    return [...customerBookings]
      .filter((booking) => booking.status === "confirmed")
      .sort((left, right) => left.checkIn.localeCompare(right.checkIn))[0] ?? null;
  }
  if (status === "past") return customerBookings.find((booking) => booking.status === "checked_out") ?? customerBookings[0] ?? null;
  return null;
};
