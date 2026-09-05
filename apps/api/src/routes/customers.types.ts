import type { BookingStatus, CustomerStayStatus } from "@otelpanel/contracts";

export type CustomerBookingSummary = {
  id: string;
  confirmationCode: string;
  status: BookingStatus;
  checkIn: string;
  checkOut: string;
  roomNames: string[];
};

export type CustomerListItem = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  identityType: "national_id" | "passport" | "other" | null;
  hasIdentityNumber: boolean;
  status: Exclude<CustomerStayStatus, "all">;
  isArchived: boolean;
  version: number;
  bookingCount: number;
  completedStayCount: number;
  relevantBooking: CustomerBookingSummary | null;
};

export type CustomerListResponse = {
  items: CustomerListItem[];
  total: number;
  counts: Record<CustomerStayStatus, number>;
};

export type CustomerDetailResponse = Omit<CustomerListItem, "relevantBooking"> & {
  bookings: CustomerBookingSummary[];
};

export type CustomerSuggestion = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  identityType: "national_id" | "passport" | "other" | null;
  hasIdentityNumber: boolean;
  completedStayCount: number;
  lastStayOn: string | null;
};
