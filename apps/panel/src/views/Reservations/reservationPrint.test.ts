import { describe, expect, it } from "vitest";

import type { ReservationListUrlState } from "./Reservations.types.js";
import { createReservationPrintApiParams, resolveReservationPrintPeriod } from "./reservationPrint.js";

const listState: ReservationListUrlState = {
  search: "Ayşe",
  status: "confirmed",
  source: "direct",
  sort: "check_in_asc",
  from: "",
  to: "",
  arrivalFrom: "2026-09-09",
  arrivalTo: "2026-09-15",
  departureFrom: "",
  departureTo: "",
  page: 4,
  bookingId: null,
};

describe("reservationPrint", () => {
  it("preserves filters while requesting the next full print page", () => {
    expect(createReservationPrintApiParams("property-1", listState, 200).toString()).toBe(
      "propertyId=property-1&search=Ay%C5%9Fe&status=confirmed&source=direct&sort=check_in_asc&limit=100&offset=200&arrivalFrom=2026-09-09&arrivalTo=2026-09-15",
    );
  });

  it("falls back to the filtered label for unsupported periods", () => {
    expect(resolveReservationPrintPeriod("month")).toBe("month");
    expect(resolveReservationPrintPeriod("quarter")).toBe("filtered");
    expect(resolveReservationPrintPeriod(null)).toBe("filtered");
  });
});
