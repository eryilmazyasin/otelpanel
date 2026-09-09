import type { ReservationListSort, ReservationListSource, ReservationListStatus } from "@otelpanel/contracts";

export type ReservationListUrlState = {
  search: string;
  status: ReservationListStatus;
  source: ReservationListSource;
  sort: ReservationListSort;
  from: string;
  to: string;
  arrivalFrom: string;
  arrivalTo: string;
  departureFrom: string;
  departureTo: string;
  page: number;
  bookingId: string | null;
};

export type ReservationListUrlPatch = Partial<ReservationListUrlState>;
