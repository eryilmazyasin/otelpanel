import type { ReservationListSort, ReservationListStatus } from "@otelpanel/contracts";

export type ReservationListUrlState = {
  search: string;
  status: ReservationListStatus;
  sort: ReservationListSort;
  from: string;
  to: string;
  page: number;
  bookingId: string | null;
};

export type ReservationListUrlPatch = Partial<ReservationListUrlState>;
