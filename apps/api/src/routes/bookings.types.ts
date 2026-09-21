import type { BookingStatus, CancellationReason } from "@otelpanel/contracts";

export type BookingRoomView = {
  id: string;
  roomId: string;
  roomName: string;
  roomTypeName: string;
  checkIn: string;
  checkOut: string;
  nightlyRateMinor: string;
  baseNightlyRateMinor: string;
  rateSource: "room_type_default" | "seasonal_rate" | "manual_override" | "legacy";
  occupancyStatus: BookingStatus;
};

export type BookingGuestView = {
  id: string;
  customerId: string;
  roomId: string;
  isPrimary: boolean;
  occupancyType: "adult" | "child";
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  identityType: "national_id" | "passport" | "other" | null;
  hasIdentityNumber: boolean;
};

export type BookingView = {
  id: string;
  confirmationCode: string;
  status: BookingStatus;
  currency: string;
  source: string;
  notes: string | null;
  isImportantNote: boolean;
  cancellationReason: CancellationReason | null;
  cancellationNote: string | null;
  cancelledAt: Date | null;
  cancelledBy: string | null;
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
  guests: BookingGuestView[];
  rooms: BookingRoomView[];
  folioId: string | null;
};
