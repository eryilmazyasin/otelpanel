import { describe, expect, it } from "vitest";

import { createReservationListSearchParams, resolveReservationListUrlState } from "./reservationListUrlState.js";

describe("reservation list URL state", () => {
  it("restores valid filters and pagination", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("q=Yasin&status=checked_in&from=2026-09-08&to=2026-09-12&page=3"))).toEqual({
      search: "Yasin",
      status: "checked_in",
      from: "2026-09-08",
      to: "2026-09-12",
      page: 3,
    });
  });

  it("falls back safely for invalid status, dates, reversed ranges and pages", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("status=unknown&from=2026-02-30&to=2026-02-01&page=-2"))).toEqual({
      search: "",
      status: "all",
      from: "",
      to: "2026-02-01",
      page: 1,
    });
    expect(resolveReservationListUrlState(new URLSearchParams("from=2026-09-12&to=2026-09-08"))).toMatchObject({ from: "2026-09-12", to: "" });
  });

  it("omits default values from the canonical URL", () => {
    expect(createReservationListSearchParams({ search: "", status: "all", from: "", to: "", page: 1 }).toString()).toBe("");
    expect(createReservationListSearchParams({ search: "Akif", status: "cancelled", from: "", to: "", page: 2 }).toString()).toBe("q=Akif&status=cancelled&page=2");
  });
});
