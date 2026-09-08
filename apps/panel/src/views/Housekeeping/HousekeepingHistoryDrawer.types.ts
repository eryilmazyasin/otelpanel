import type { Room } from "../../types.js";

export type HousekeepingHistoryDrawerProps = {
  room: Room | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timezone: string;
};
