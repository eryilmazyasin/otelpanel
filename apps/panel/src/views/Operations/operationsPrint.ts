import type { BookingOperation } from "@otelpanel/contracts";

import type { OperationsPrintKind } from "./Operations.types.js";

export const resolveOperationsPrintKind = (value: string | undefined): OperationsPrintKind | null => (
  value === "arrivals" || value === "departures" ? value : null
);

export const getPrintableOperations = (
  operations: BookingOperation[],
  kind: OperationsPrintKind,
): BookingOperation[] => operations
  .filter((operation) => operation.kind === (kind === "arrivals" ? "arrival_today" : "departure_today"))
  .sort((left, right) => (
    (left.roomNames[0] ?? "").localeCompare(right.roomNames[0] ?? "", "tr", { numeric: true })
    || (left.primaryGuestName ?? "").localeCompare(right.primaryGuestName ?? "", "tr")
  ));
