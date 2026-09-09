import type { HousekeepingStatus } from "@otelpanel/contracts";

export type SameDayTurnoverCandidate = {
  roomId: string;
  roomName: string;
  housekeepingStatus: HousekeepingStatus | null;
  bookingId: string;
  confirmationCode: string;
  bookingStatus: string;
  occupancyStatus: string;
  checkIn: string;
  checkOut: string;
};
