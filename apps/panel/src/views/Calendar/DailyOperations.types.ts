import type { BookingOperation } from "@otelpanel/contracts";

export type DailyOperationCounts = Record<BookingOperation["kind"], number>;

export type DailyOperationsOverview = {
  counts: DailyOperationCounts;
  priorityOperations: BookingOperation[];
  remainingCount: number;
};

export type DailyOperationsProps = {
  operations: BookingOperation[];
  isLoading: boolean;
  hasError: boolean;
};
