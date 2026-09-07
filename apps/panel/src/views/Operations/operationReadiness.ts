import type { BookingOperation } from "@otelpanel/contracts";

import type { ArrivalReadiness } from "./Operations.types.js";

export const getArrivalReadiness = (operation: BookingOperation): ArrivalReadiness | null => {
  if (operation.status !== "confirmed") return null;

  return {
    isReady: operation.missingIdentityGuestCount === 0 && operation.unreadyRoomNames.length === 0,
    missingIdentityGuestCount: operation.missingIdentityGuestCount,
    unreadyRoomNames: operation.unreadyRoomNames,
  };
};
