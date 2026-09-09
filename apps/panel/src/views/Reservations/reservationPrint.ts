import type { ReservationListUrlState } from "./Reservations.types.js";

export const reservationPrintPeriodLabels = {
  today: "Bugünkü girişler",
  week: "Gelecek 7 günlük girişler",
  month: "Aylık giriş listesi",
  filtered: "Filtrelenmiş rezervasyon listesi",
} as const;

export const resolveReservationPrintPeriod = (value: string | null) => (
  value && value in reservationPrintPeriodLabels
    ? value as keyof typeof reservationPrintPeriodLabels
    : "filtered"
);

export const createReservationPrintApiParams = (
  propertyId: string,
  state: ReservationListUrlState,
  offset: number,
) => {
  const params = new URLSearchParams({
    propertyId,
    search: state.search,
    status: state.status,
    source: state.source,
    sort: state.sort,
    limit: "100",
    offset: String(offset),
  });

  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.arrivalFrom) params.set("arrivalFrom", state.arrivalFrom);
  if (state.arrivalTo) params.set("arrivalTo", state.arrivalTo);
  if (state.departureFrom) params.set("departureFrom", state.departureFrom);
  if (state.departureTo) params.set("departureTo", state.departureTo);

  return params;
};
