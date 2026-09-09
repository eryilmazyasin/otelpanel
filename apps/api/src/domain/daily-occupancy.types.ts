export type DailyOccupancyInput = {
  totalRoomCount: number;
  activeRoomIds: string[];
  outOfServiceRoomIds: string[];
  occupiedRoomIds: string[];
};

export type DailyOccupancyTotals = {
  totalRooms: number;
  inactiveRooms: number;
  outOfServiceRooms: number;
  sellableRooms: number;
  occupiedRooms: number;
  vacantRooms: number;
  occupancyRate: number;
};
