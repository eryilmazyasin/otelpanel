import type { BookingStatus } from "@otelpanel/contracts";

export type ReservationConfirmationInput = {
  propertyName: string;
  timezone: string;
  generatedAt: string;
  booking: {
    confirmationCode: string;
    status: BookingStatus;
    currency: string;
    primaryGuest: { firstName: string; lastName: string } | null;
    guests: Array<{ firstName: string; lastName: string; occupancyType: "adult" | "child" }>;
    rooms: Array<{ roomTypeName?: string; roomName: string; checkIn: string; checkOut: string }>;
  };
  statement?: {
    totalChargesMinor: string;
    totalAdjustmentsMinor: string;
    totalPaymentsMinor: string;
    totalRefundsMinor: string;
    balanceMinor: string;
  };
};

export type ReservationConfirmationViewModel = {
  propertyName: string;
  timezone: string;
  title: string;
  statusLabel: string;
  confirmationCode: string;
  generatedAt: string;
  currency: string;
  primaryGuestName: string | null;
  guests: Array<{ name: string; occupancyLabel: string }>;
  rooms: Array<{ roomTypeName: string; roomName: string; checkIn: string; checkOut: string; nights: number }>;
  finance: {
    total: string;
    netCollected: string;
    balance: string;
    balanceLabel: string;
  } | null;
};
