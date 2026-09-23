import type { BookingOperation, FolioDisposition } from "@otelpanel/contracts";

export type OperationsFilter = "all" | "overdue" | "arrivals" | "departures";

export type OperationsPrintKind = "arrivals" | "departures";

type OperationQuickActionBase = {
  bookingId: string;
  version: number;
};

export type OperationQuickActionInput = OperationQuickActionBase & (
  | { action: "check-in" | "check-out" }
  | { action: "no-show"; folioDisposition: FolioDisposition }
);

export type OperationsListResult = {
  items: BookingOperation[];
  counts: Record<OperationsFilter, number>;
};

export type ArrivalReadiness = {
  isReady: boolean;
  missingIdentityGuestCount: number;
  unreadyRoomNames: string[];
};
