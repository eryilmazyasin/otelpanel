import { dateSchema, reservationListStatusSchema } from "@otelpanel/contracts";

import type { ReservationListUrlState } from "./Reservations.types.js";

const resolvePage = (value: string | null) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

export const resolveReservationListUrlState = (searchParams: URLSearchParams): ReservationListUrlState => {
  const requestedFrom = searchParams.get("from");
  const requestedTo = searchParams.get("to");
  const from = requestedFrom && dateSchema.safeParse(requestedFrom).success ? requestedFrom : "";
  const validTo = requestedTo && dateSchema.safeParse(requestedTo).success ? requestedTo : "";

  return {
    search: (searchParams.get("q") ?? "").slice(0, 100),
    status: reservationListStatusSchema.catch("all").parse(searchParams.get("status") ?? "all"),
    from,
    to: validTo && (!from || validTo >= from) ? validTo : "",
    page: resolvePage(searchParams.get("page")),
  };
};

export const createReservationListSearchParams = (state: ReservationListUrlState) => {
  const params = new URLSearchParams();
  if (state.search) params.set("q", state.search);
  if (state.status !== "all") params.set("status", state.status);
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
};
