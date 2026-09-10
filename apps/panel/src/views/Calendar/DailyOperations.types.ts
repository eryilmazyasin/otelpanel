import type { BookingOperation, DailyOperationsSummary } from "@otelpanel/contracts";

export type DailyOperationCounts = Record<BookingOperation["kind"], number>;

export type DailyOperationsOverview = {
  counts: DailyOperationCounts;
  priorityOperations: BookingOperation[];
  remainingCount: number;
};

export type DailyOperationsProps = {
  summary: DailyOperationsSummary | undefined;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
};
