import type { BookingOperation } from "@otelpanel/contracts";

export type OperationsFilter = "all" | "overdue" | "arrivals" | "departures";

export type OperationsPrintKind = "arrivals" | "departures";

export type OperationQuickActionInput = {
  bookingId: string;
  version: number;
  action: "check-in" | "check-out" | "no-show";
};

export type OperationsListResult = {
  items: BookingOperation[];
  counts: Record<OperationsFilter, number>;
};

export type ArrivalReadiness = {
  isReady: boolean;
  missingIdentityGuestCount: number;
  unreadyRoomNames: string[];
};
