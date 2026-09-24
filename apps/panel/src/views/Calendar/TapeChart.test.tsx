import { renderToStaticMarkup } from "react-dom/server";
import { addDays, format } from "date-fns";
import { describe, expect, it } from "vitest";

import type { Booking, Room } from "../../types.js";
import { TapeChart } from "./TapeChart.js";

describe("TapeChart empty rooms", () => {
  it("shows non-interactive preview rows without presenting fake rooms", () => {
    const markup = renderToStaticMarkup(<TapeChart
      dates={[new Date("2026-09-24T12:00:00")]}
      businessDate="2026-09-24"
      rooms={[]}
      bookings={[]}
      outOfServiceEntries={[]}
      onSelectBooking={() => undefined}
      onSelectCell={() => undefined}
    />);

    expect(markup).toContain("0 oda");
    expect(markup.match(/aria-hidden="true"/g)).toHaveLength(3);
    expect(markup).not.toContain("<button");
  });
});

describe("TapeChart 60-room acceptance fixture", () => {
  it("renders 60 room rows and 120 visible booking cards without truncating the data", () => {
    const start = new Date("2026-09-24T12:00:00");
    const dates = Array.from({ length: 21 }, (_, index) => addDays(start, index));
    const rooms: Room[] = Array.from({ length: 60 }, (_, index) => ({
      id: `room-${index + 1}`,
      name: String(101 + index),
      floor: String(Math.floor(index / 10) + 1),
      roomTypeId: "standard",
      roomTypeName: "Standard",
      capacityAdults: 2,
      capacityChildren: 0,
      defaultNightlyRateMinor: "100000",
      isActive: true,
      housekeepingStatus: "clean",
      housekeepingNote: null,
      housekeepingUpdatedAt: null,
      housekeepingChangedByName: null,
    }));
    const bookings: Booking[] = rooms.flatMap((room, roomIndex) => [2, 10].map((startDay, stayIndex) => {
      const bookingId = `booking-${roomIndex}-${stayIndex}`;
      const guestId = `guest-${roomIndex}-${stayIndex}`;
      return {
        id: bookingId,
        confirmationCode: `TEST-${roomIndex}-${stayIndex}`,
        status: "confirmed",
        currency: "TRY",
        source: "direct",
        notes: null,
        isImportantNote: false,
        cancellationReason: null,
        cancellationNote: null,
        cancelledAt: null,
        cancelledBy: null,
        version: 1,
        primaryGuest: { id: guestId, firstName: "Test", lastName: String(roomIndex), email: null, phone: null, identityType: null, hasIdentityNumber: false },
        guests: [{ id: guestId, customerId: guestId, roomId: room.id, isPrimary: true, occupancyType: "adult", firstName: "Test", lastName: String(roomIndex), email: null, phone: null, identityType: null, hasIdentityNumber: false }],
        rooms: [{ id: `booking-room-${bookingId}`, roomId: room.id, roomName: room.name, checkIn: format(addDays(start, startDay), "yyyy-MM-dd"), checkOut: format(addDays(start, startDay + 2), "yyyy-MM-dd"), nightlyRateMinor: "100000", baseNightlyRateMinor: "100000", rateSource: "room_type_default", occupancyStatus: "confirmed" }],
        folioId: `folio-${bookingId}`,
      };
    }));

    const markup = renderToStaticMarkup(<TapeChart
      dates={dates}
      businessDate="2026-09-24"
      rooms={rooms}
      bookings={bookings}
      outOfServiceEntries={[]}
      onSelectBooking={() => undefined}
      onSelectCell={() => undefined}
    />);

    expect(markup).toContain("60 oda");
    expect(markup).toContain("Oda 101");
    expect(markup).toContain("Oda 160");
    expect(markup.match(/aria-describedby="booking-tooltip-/g)).toHaveLength(120);
  });
});
