import { describe, expect, it } from "vitest";

import type { CustomerBookingSummary } from "../routes/customers.types.js";
import { getCustomerStatus, getRelevantBooking } from "./customer-status.js";

const createBooking = (overrides: Partial<CustomerBookingSummary> = {}): CustomerBookingSummary => ({
  id: "booking-1",
  confirmationCode: "OP-12345678",
  status: "confirmed",
  checkIn: "2026-09-10",
  checkOut: "2026-09-12",
  roomNames: ["101"],
  ...overrides,
});

describe("customer stay status", () => {
  it("prioritizes an active stay over future reservations", () => {
    const bookings = [
      createBooking({ id: "future", checkIn: "2026-10-01", checkOut: "2026-10-03" }),
      createBooking({ id: "active", status: "checked_in", checkIn: "2026-09-04", checkOut: "2026-09-07" }),
    ];

    expect(getCustomerStatus(bookings, "2026-09-05")).toBe("occupied");
    expect(getRelevantBooking(bookings, "occupied")?.id).toBe("active");
  });

  it("selects the nearest upcoming confirmed reservation", () => {
    const bookings = [
      createBooking({ id: "later", checkIn: "2026-10-01", checkOut: "2026-10-03" }),
      createBooking({ id: "nearest", status: "confirmed", checkIn: "2026-09-10", checkOut: "2026-09-12" }),
    ];

    expect(getCustomerStatus(bookings, "2026-09-05")).toBe("upcoming");
    expect(getRelevantBooking(bookings, "upcoming")?.id).toBe("nearest");
  });

  it("keeps cancelled-only and reservation-free profiles out of the historical stay group", () => {
    const bookings = [createBooking({ status: "cancelled" })];

    expect(getCustomerStatus(bookings, "2026-09-05")).toBe("new");
    expect(getCustomerStatus([], "2026-09-05")).toBe("new");
    expect(getRelevantBooking(bookings, "new")).toBeNull();
  });
});
