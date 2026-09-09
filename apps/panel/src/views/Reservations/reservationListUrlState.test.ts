import { describe, expect, it } from "vitest";

import { createReservationListSearchParams, resolveReservationListUrlState } from "./reservationListUrlState.js";

describe("reservation list URL state", () => {
  it("restores valid filters and pagination", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("q=Yasin&status=checked_in&source=booking_com&sort=check_in_asc&from=2026-09-08&to=2026-09-12&arrivalFrom=2026-09-09&arrivalTo=2026-09-15&page=3&booking=550e8400-e29b-41d4-a716-446655440000"))).toEqual({
      search: "Yasin",
      status: "checked_in",
      source: "booking_com",
      sort: "check_in_asc",
      from: "2026-09-08",
      to: "2026-09-12",
      arrivalFrom: "2026-09-09",
      arrivalTo: "2026-09-15",
      departureFrom: "",
      departureTo: "",
      page: 3,
      bookingId: "550e8400-e29b-41d4-a716-446655440000",
    });
  });

  it("falls back safely for invalid status, dates, reversed ranges and pages", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("status=unknown&from=2026-02-30&to=2026-02-01&page=-2"))).toEqual({
      search: "",
      status: "all",
      source: "all",
      sort: "created_desc",
      from: "",
      to: "2026-02-01",
      arrivalFrom: "",
      arrivalTo: "",
      departureFrom: "",
      departureTo: "",
      page: 1,
      bookingId: null,
    });
    expect(resolveReservationListUrlState(new URLSearchParams("from=2026-09-12&to=2026-09-08"))).toMatchObject({ from: "2026-09-12", to: "" });
  });

  it("omits default values from the canonical URL", () => {
    expect(createReservationListSearchParams({ search: "", status: "all", source: "all", sort: "created_desc", from: "", to: "", arrivalFrom: "", arrivalTo: "", departureFrom: "", departureTo: "", page: 1, bookingId: null }).toString()).toBe("");
    expect(createReservationListSearchParams({ search: "Akif", status: "cancelled", source: "agency", sort: "check_out_desc", from: "", to: "", arrivalFrom: "2026-09-09", arrivalTo: "2026-09-15", departureFrom: "", departureTo: "", page: 2, bookingId: "550e8400-e29b-41d4-a716-446655440000" }).toString()).toBe("q=Akif&status=cancelled&source=agency&sort=check_out_desc&arrivalFrom=2026-09-09&arrivalTo=2026-09-15&page=2&booking=550e8400-e29b-41d4-a716-446655440000");
  });

  it("removes an invalid reservation detail id from the canonical URL", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("booking=not-a-booking-id"))).toMatchObject({ bookingId: null });
  });

  it("falls back to newest-created ordering for an invalid sort value", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("sort=guest_name"))).toMatchObject({ sort: "created_desc" });
  });

  it("falls back to all sources for an invalid source value", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("source=social_media"))).toMatchObject({ source: "all" });
  });

  it("cleans invalid and reversed planned-arrival ranges", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("arrivalFrom=2026-02-30&arrivalTo=2026-09-15"))).toMatchObject({ arrivalFrom: "", arrivalTo: "2026-09-15" });
    expect(resolveReservationListUrlState(new URLSearchParams("arrivalFrom=2026-09-15&arrivalTo=2026-09-09"))).toMatchObject({ arrivalFrom: "2026-09-15", arrivalTo: "" });
  });

  it("restores and cleans planned-departure ranges", () => {
    expect(resolveReservationListUrlState(new URLSearchParams("departureFrom=2026-09-10&departureTo=2026-09-16"))).toMatchObject({ departureFrom: "2026-09-10", departureTo: "2026-09-16" });
    expect(resolveReservationListUrlState(new URLSearchParams("departureFrom=2026-09-16&departureTo=2026-09-10"))).toMatchObject({ departureFrom: "2026-09-16", departureTo: "" });
  });
});
