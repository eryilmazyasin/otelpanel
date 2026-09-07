import type { BookingOperation } from "@otelpanel/contracts";

export type OperationsFilter = "all" | "overdue" | "arrivals" | "departures";

export type OperationsListResult = {
  items: BookingOperation[];
  counts: Record<OperationsFilter, number>;
};
