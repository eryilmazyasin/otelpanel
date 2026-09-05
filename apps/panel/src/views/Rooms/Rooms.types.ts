import type { z } from "zod";

import type { Room } from "../../types.js";
import type { roomFormSchema, roomTypeFormSchema } from "./roomForms.js";

export type RoomType = {
  id: string;
  name: string;
  capacityAdults: number;
  capacityChildren: number;
  defaultNightlyRateMinor: string;
};

export type RoomTypeFormValues = z.infer<typeof roomTypeFormSchema>;
export type RoomFormValues = z.infer<typeof roomFormSchema>;

export type RoomTypeFormDrawerProps = {
  roomType: RoomType | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type RoomFormDrawerProps = {
  room: Room | null;
  roomTypes: RoomType[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};
