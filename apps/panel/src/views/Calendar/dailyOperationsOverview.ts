import type { BookingOperation } from "@otelpanel/contracts";

import type { DailyOperationCounts, DailyOperationsOverview } from "./DailyOperations.types.js";

const operationPriority: Record<BookingOperation["kind"], number> = {
  departure_overdue: 0,
  arrival_overdue: 1,
  departure_today: 2,
  arrival_today: 3,
};

export const getDailyOperationsOverview = (
  operations: BookingOperation[],
  visibleLimit = 3,
): DailyOperationsOverview => {
  const counts: DailyOperationCounts = {
    arrival_today: 0,
    arrival_overdue: 0,
    departure_today: 0,
    departure_overdue: 0,
  };
  operations.forEach((operation) => { counts[operation.kind] += 1; });

  const orderedOperations = [...operations].sort((left, right) => (
    operationPriority[left.kind] - operationPriority[right.kind]
    || left.scheduledDate.localeCompare(right.scheduledDate)
    || left.confirmationCode.localeCompare(right.confirmationCode)
  ));
  const priorityOperations = orderedOperations.slice(0, visibleLimit);

  return {
    counts,
    priorityOperations,
    remainingCount: Math.max(0, operations.length - priorityOperations.length),
  };
};
