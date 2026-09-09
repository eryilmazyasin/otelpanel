import type { SameDayTurnoverRoom } from "@otelpanel/contracts";

import type { SameDayTurnoverCandidate } from "./same-day-turnover.types.js";

export const getSameDayTurnoverRooms = (
  candidates: SameDayTurnoverCandidate[],
  businessDate: string,
): SameDayTurnoverRoom[] => {
  const departuresByRoomId = new Map(candidates
    .filter((candidate) => (
      candidate.checkOut === businessDate
      && ["checked_in", "checked_out"].includes(candidate.occupancyStatus)
      && ["checked_in", "checked_out"].includes(candidate.bookingStatus)
    ))
    .map((candidate) => [candidate.roomId, candidate]));

  return candidates
    .filter((candidate) => (
      candidate.checkIn === businessDate
      && candidate.occupancyStatus === "confirmed"
      && candidate.bookingStatus === "confirmed"
    ))
    .flatMap((arrival) => {
      const departure = departuresByRoomId.get(arrival.roomId);
      if (!departure || departure.bookingId === arrival.bookingId) return [];

      return [{
        roomId: arrival.roomId,
        roomName: arrival.roomName,
        housekeepingStatus: arrival.housekeepingStatus,
        departureBookingId: departure.bookingId,
        departureConfirmationCode: departure.confirmationCode,
        arrivalBookingId: arrival.bookingId,
        arrivalConfirmationCode: arrival.confirmationCode,
      }];
    })
    .sort((left, right) => left.roomName.localeCompare(right.roomName, "tr"));
};
