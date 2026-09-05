import type { BookingStatus, CustomerStayStatus } from "@otelpanel/contracts";
import type { z } from "zod";

import type { customerFormSchema } from "./customerForm.js";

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
  bookingCount: number;
  completedStayCount: number;
  relevantBooking: CustomerBookingSummary | null;
};

export type CustomerListResponse = {
  items: CustomerListItem[];
  total: number;
  counts: Record<CustomerStayStatus, number>;
};

export type CustomerDetail = Omit<CustomerListItem, "relevantBooking"> & {
  bookings: CustomerBookingSummary[];
};

export type CustomerDrawerProps = {
  customer: CustomerListItem | null;
  propertyId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type CustomerEditFormProps = {
  customer: CustomerDetail;
  propertyId: string;
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onSaved: () => void;
};

export type CustomerFormValues = z.input<typeof customerFormSchema>;
