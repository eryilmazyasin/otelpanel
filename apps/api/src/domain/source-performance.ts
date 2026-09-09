import { bookingSourceSchema, sourcePerformanceReportSchema } from "@otelpanel/contracts";

import type { SourcePerformanceAccumulator, SourcePerformanceBookingRow, SourcePerformanceRoomRow } from "./source-performance.types.js";

const getDateDifference = (from: string, to: string) => {
  const fromTime = new Date(`${from}T12:00:00.000Z`).getTime();
  const toTime = new Date(`${to}T12:00:00.000Z`).getTime();
  return Math.max(0, Math.round((toTime - fromTime) / 86_400_000));
};

const getLossRate = (cancelledCount: number, noShowCount: number, bookingCount: number) => (
  bookingCount === 0 ? 0 : Math.round(((cancelledCount + noShowCount) / bookingCount) * 1_000) / 10
);

export const getSourcePerformanceReport = (
  from: string,
  to: string,
  bookingRows: SourcePerformanceBookingRow[],
  roomRows: SourcePerformanceRoomRow[],
) => {
  const roomNightsByBooking = new Map<string, number>();
  roomRows.forEach((room) => {
    roomNightsByBooking.set(room.bookingId, (roomNightsByBooking.get(room.bookingId) ?? 0) + getDateDifference(room.checkIn, room.checkOut));
  });

  const bySource = new Map<string, SourcePerformanceAccumulator>();
  bookingRows.forEach((booking) => {
    const source = bookingSourceSchema.catch("other").parse(booking.source);
    const current = bySource.get(source) ?? {
      source,
      bookingCount: 0,
      roomNightCount: 0,
      cancelledCount: 0,
      noShowCount: 0,
    };
    current.bookingCount += 1;
    current.roomNightCount += roomNightsByBooking.get(booking.id) ?? 0;
    current.cancelledCount += booking.status === "cancelled" ? 1 : 0;
    current.noShowCount += booking.status === "no_show" ? 1 : 0;
    bySource.set(source, current);
  });

  const sources = [...bySource.values()].map((item) => ({
    ...item,
    lossRate: getLossRate(item.cancelledCount, item.noShowCount, item.bookingCount),
  })).sort((left, right) => right.bookingCount - left.bookingCount || right.roomNightCount - left.roomNightCount || left.source.localeCompare(right.source));
  const totals = sources.reduce((total, item) => ({
    bookingCount: total.bookingCount + item.bookingCount,
    roomNightCount: total.roomNightCount + item.roomNightCount,
    cancelledCount: total.cancelledCount + item.cancelledCount,
    noShowCount: total.noShowCount + item.noShowCount,
    lossRate: 0,
  }), { bookingCount: 0, roomNightCount: 0, cancelledCount: 0, noShowCount: 0, lossRate: 0 });
  totals.lossRate = getLossRate(totals.cancelledCount, totals.noShowCount, totals.bookingCount);

  return sourcePerformanceReportSchema.parse({ from, to, totals, sources });
};
