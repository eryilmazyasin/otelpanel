import type { DailyOccupancyInput, DailyOccupancyTotals } from "./daily-occupancy.types.js";

export const getDailyOccupancyTotals = ({
  totalRoomCount,
  activeRoomIds,
  outOfServiceRoomIds,
  occupiedRoomIds,
}: DailyOccupancyInput): DailyOccupancyTotals => {
  const activeRooms = new Set(activeRoomIds);
  const outOfServiceRooms = new Set(outOfServiceRoomIds.filter((roomId) => activeRooms.has(roomId)));
  const sellableRooms = new Set([...activeRooms].filter((roomId) => !outOfServiceRooms.has(roomId)));
  const occupiedRooms = new Set(occupiedRoomIds.filter((roomId) => sellableRooms.has(roomId)));
  const sellableRoomCount = sellableRooms.size;
  const occupiedRoomCount = occupiedRooms.size;

  return {
    totalRooms: totalRoomCount,
    inactiveRooms: Math.max(0, totalRoomCount - activeRooms.size),
    outOfServiceRooms: outOfServiceRooms.size,
    sellableRooms: sellableRoomCount,
    occupiedRooms: occupiedRoomCount,
    vacantRooms: Math.max(0, sellableRoomCount - occupiedRoomCount),
    occupancyRate: sellableRoomCount === 0 ? 0 : Math.round((occupiedRoomCount / sellableRoomCount) * 1000) / 10,
  };
};
