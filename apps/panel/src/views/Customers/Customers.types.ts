import type { BookingStatus, CustomerStayStatus } from "@otelpanel/contracts";
import type { ZodType, z } from "zod";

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
  isArchived: boolean;
  version: number;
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

export type CustomerProfileFormProps = {
  defaultValues: CustomerFormValues;
  hasStoredIdentity: boolean;
  identityRevealPath?: string;
  schema: ZodType<CustomerFormValues, CustomerFormValues>;
  submitLabel: string;
  isPending: boolean;
  errorMessage?: string | undefined;
  onCancel: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onSubmit: (values: CustomerFormValues) => void;
};

export type CustomerCreateDrawerProps = {
  propertyId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

export type CustomerComboboxProps = {
  id?: string;
  label?: string;
  propertyId: string;
  selectedCustomer: CustomerSuggestion | null;
  onSelect: (customer: CustomerSuggestion | null) => void;
};
