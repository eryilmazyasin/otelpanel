import type { BookingSource, BookingStatus } from "@otelpanel/contracts";

export type SourcePerformanceBookingRow = {
  id: string;
  source: string;
  status: BookingStatus;
};

export type SourcePerformanceRoomRow = {
  bookingId: string;
  checkIn: string;
  checkOut: string;
};

export type SourcePerformanceAccumulator = {
  source: BookingSource;
  bookingCount: number;
  roomNightCount: number;
  cancelledCount: number;
  noShowCount: number;
};
