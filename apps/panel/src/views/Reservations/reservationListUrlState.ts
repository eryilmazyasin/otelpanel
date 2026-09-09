import { dateSchema, reservationListSortSchema, reservationListSourceSchema, reservationListStatusSchema, uuidSchema } from "@otelpanel/contracts";

import type { ReservationListUrlState } from "./Reservations.types.js";

const resolvePage = (value: string | null) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

export const resolveReservationListUrlState = (searchParams: URLSearchParams): ReservationListUrlState => {
  const requestedFrom = searchParams.get("from");
  const requestedTo = searchParams.get("to");
  const requestedBookingId = searchParams.get("booking");
  const requestedArrivalFrom = searchParams.get("arrivalFrom");
  const requestedArrivalTo = searchParams.get("arrivalTo");
  const requestedDepartureFrom = searchParams.get("departureFrom");
  const requestedDepartureTo = searchParams.get("departureTo");
  const from = requestedFrom && dateSchema.safeParse(requestedFrom).success ? requestedFrom : "";
  const validTo = requestedTo && dateSchema.safeParse(requestedTo).success ? requestedTo : "";
  const arrivalFrom = requestedArrivalFrom && dateSchema.safeParse(requestedArrivalFrom).success ? requestedArrivalFrom : "";
  const validArrivalTo = requestedArrivalTo && dateSchema.safeParse(requestedArrivalTo).success ? requestedArrivalTo : "";
  const departureFrom = requestedDepartureFrom && dateSchema.safeParse(requestedDepartureFrom).success ? requestedDepartureFrom : "";
  const validDepartureTo = requestedDepartureTo && dateSchema.safeParse(requestedDepartureTo).success ? requestedDepartureTo : "";
  const bookingId = uuidSchema.safeParse(requestedBookingId);

  return {
    search: (searchParams.get("q") ?? "").slice(0, 100),
    status: reservationListStatusSchema.catch("all").parse(searchParams.get("status") ?? "all"),
    source: reservationListSourceSchema.catch("all").parse(searchParams.get("source") ?? "all"),
    sort: reservationListSortSchema.catch("created_desc").parse(searchParams.get("sort") ?? "created_desc"),
    from,
    to: validTo && (!from || validTo >= from) ? validTo : "",
    arrivalFrom,
    arrivalTo: validArrivalTo && (!arrivalFrom || validArrivalTo >= arrivalFrom) ? validArrivalTo : "",
    departureFrom,
    departureTo: validDepartureTo && (!departureFrom || validDepartureTo >= departureFrom) ? validDepartureTo : "",
    page: resolvePage(searchParams.get("page")),
    bookingId: bookingId.success ? bookingId.data : null,
  };
};

export const createReservationListSearchParams = (state: ReservationListUrlState) => {
  const params = new URLSearchParams();
  if (state.search) params.set("q", state.search);
  if (state.status !== "all") params.set("status", state.status);
  if (state.source !== "all") params.set("source", state.source);
  if (state.sort !== "created_desc") params.set("sort", state.sort);
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.arrivalFrom) params.set("arrivalFrom", state.arrivalFrom);
  if (state.arrivalTo) params.set("arrivalTo", state.arrivalTo);
  if (state.departureFrom) params.set("departureFrom", state.departureFrom);
  if (state.departureTo) params.set("departureTo", state.departureTo);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.bookingId) params.set("booking", state.bookingId);
  return params;
};
