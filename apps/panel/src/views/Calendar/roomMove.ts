import type { RoomMovePricingRoom } from "./RoomMoveDialog.types.js";

export const isComplimentaryUpgradeEligible = (
  sourceRoom: RoomMovePricingRoom | undefined,
  targetRoom: RoomMovePricingRoom | undefined,
) => Boolean(sourceRoom && targetRoom
  && sourceRoom.roomTypeId !== targetRoom.roomTypeId
  && BigInt(targetRoom.defaultNightlyRateMinor) > BigInt(sourceRoom.defaultNightlyRateMinor));
