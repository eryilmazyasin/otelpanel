import { describe, expect, it } from "vitest";

import { bookingStayFormSchema, reservationFormSchema } from "./reservationForm.js";

const validForm = {
  status: "confirmed",
  firstName: "Ayşe",
  lastName: "Yılmaz",
  phone: "",
  email: "",
  identityNumber: "",
  notes: "",
  rooms: [{
    roomId: "room-1",
    checkIn: "2026-09-10",
    checkOut: "2026-09-12",
    nightlyRate: 2_500,
  }],
} as const;

const validEditForm = {
  firstName: "Ayşe",
  lastName: "Yılmaz",
  phone: "05550000000",
  email: "ayse@example.com",
  identityType: "national_id",
  identityNumber: "",
  notes: "",
  rooms: validForm.rooms,
} as const;

describe("reservation form validation", () => {
  it("accepts a checkout date after check-in", () => {
    expect(reservationFormSchema.safeParse(validForm).success).toBe(true);
  });

  it("shows a meaningful error when checkout is before check-in", () => {
    const result = reservationFormSchema.safeParse({
      ...validForm,
      rooms: [{ ...validForm.rooms[0], checkOut: "2026-09-06" }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(expect.objectContaining({
        path: ["rooms", 0, "checkOut"],
        message: "Çıkış tarihi giriş tarihinden sonra olmalıdır.",
      }));
    }
  });

  it("allows guest details to be corrected without replacing the stored identity number", () => {
    expect(bookingStayFormSchema.safeParse(validEditForm).success).toBe(true);
  });
});
