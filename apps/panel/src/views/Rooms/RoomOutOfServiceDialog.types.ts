import type { Room } from "../../types.js";

export type RoomOutOfServiceDialogProps = {
  room: Room | null;
  businessDate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};
