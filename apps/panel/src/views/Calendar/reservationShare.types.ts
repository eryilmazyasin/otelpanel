import type { BookingStatus } from "@otelpanel/contracts";

export type ReservationShareInput = {
  propertyName: string;
  primaryGuestName: string;
  confirmationCode: string;
  status: BookingStatus;
  rooms: Array<{
    roomTypeName?: string;
    roomName: string;
    checkIn: string;
    checkOut: string;
  }>;
  primaryGuestEmail?: string | null | undefined;
};

export type ReservationShareLinks = {
  message: string;
  whatsappUrl: string;
  emailUrl: string;
};
