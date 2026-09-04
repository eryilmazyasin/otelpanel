import type { BookingStatus } from "@otelpanel/contracts";

export type BookingRoomView = {
  id: string;
  roomId: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nightlyRateMinor: string;
};

export type BookingView = {
  id: string;
  confirmationCode: string;
  status: BookingStatus;
  currency: string;
  source: string;
  notes: string | null;
  version: number;
  primaryGuest: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    identityType: "national_id" | "passport" | "other" | null;
    hasIdentityNumber: boolean;
  } | null;
  rooms: BookingRoomView[];
  folioId: string | null;
};
