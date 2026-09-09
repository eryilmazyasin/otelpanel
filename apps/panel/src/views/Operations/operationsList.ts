import type { BookingOperation } from "@otelpanel/contracts";

import { getDailyOperationsOverview } from "../Calendar/dailyOperationsOverview.js";
import type { OperationsFilter, OperationsListResult } from "./Operations.types.js";

export const getOperationsList = (
  operations: BookingOperation[],
  filter: OperationsFilter,
  search: string,
): OperationsListResult => {
  const normalizedSearch = search.trim().toLocaleLowerCase("tr-TR");
  const counts = {
    all: operations.length,
    overdue: operations.filter((operation) => operation.kind.endsWith("overdue")).length,
    arrivals: operations.filter((operation) => operation.kind.startsWith("arrival")).length,
    departures: operations.filter((operation) => operation.kind.startsWith("departure")).length,
  };
  const orderedOperations = getDailyOperationsOverview(operations, operations.length).priorityOperations;
  const items = orderedOperations.filter((operation) => {
    if (filter === "overdue" && !operation.kind.endsWith("overdue")) return false;
    if (filter === "arrivals" && !operation.kind.startsWith("arrival")) return false;
    if (filter === "departures" && !operation.kind.startsWith("departure")) return false;
    if (!normalizedSearch) return true;
    return [operation.primaryGuestName ?? "", operation.confirmationCode, operation.notes ?? "", ...operation.roomNames]
      .some((value) => value.toLocaleLowerCase("tr-TR").includes(normalizedSearch));
  });

  return { items, counts };
};
