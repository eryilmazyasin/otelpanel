import type { ReservationListStatus } from "@otelpanel/contracts";

export type ReservationListUrlState = {
  search: string;
  status: ReservationListStatus;
  from: string;
  to: string;
  page: number;
};

export type ReservationListUrlPatch = Partial<ReservationListUrlState>;
