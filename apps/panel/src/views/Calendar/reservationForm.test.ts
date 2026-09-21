import { describe, expect, it } from "vitest";

import { bookingStayFormSchema, reservationFormSchema } from "./reservationForm.js";

const validForm = {
  source: "direct",
  customerId: "",
  primaryRoomId: "room-1",
  firstName: "Ayşe",
  lastName: "Yılmaz",
  phone: "",
  email: "",
  identityType: "national_id",
  identityNumber: "",
  additionalGuests: [],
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
  additionalGuests: [],
  notes: "",
  rooms: validForm.rooms,
} as const;

describe("reservation form validation", () => {
  it("defaults the reservation source to direct", () => {
    const { source: _source, ...formWithoutSource } = validForm;

    expect(reservationFormSchema.parse(formWithoutSource).source).toBe("direct");
  });

  it("accepts a checkout date after check-in", () => {
    expect(reservationFormSchema.safeParse(validForm).success).toBe(true);
  });

  it("requires note content when marked important", () => {
    expect(reservationFormSchema.safeParse({ ...validForm, isImportantNote: true }).success).toBe(false);
    expect(reservationFormSchema.safeParse({ ...validForm, notes: "Geç giriş", isImportantNote: true }).success).toBe(true);
    expect(bookingStayFormSchema.safeParse({ ...validEditForm, isImportantNote: true }).success).toBe(false);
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

  it("requires every additional guest to be assigned to a selected room", () => {
    const result = reservationFormSchema.safeParse({
      ...validForm,
      additionalGuests: [{
        roomId: "room-2",
        occupancyType: "adult",
        firstName: "Mehmet",
        lastName: "Yılmaz",
        phone: "",
        email: "",
        identityType: "national_id",
        identityNumber: "",
      }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(expect.objectContaining({
        path: ["additionalGuests", 0, "roomId"],
        message: "Konaklayan rezervasyondaki odalardan birine atanmalıdır.",
      }));
    }
  });

  it("does not allow the same room to be selected more than once", () => {
    const result = reservationFormSchema.safeParse({
      ...validForm,
      rooms: [validForm.rooms[0], { ...validForm.rooms[0], checkIn: "2026-09-13", checkOut: "2026-09-15" }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(expect.objectContaining({
        path: ["rooms", 1, "roomId"],
        message: "Aynı oda birden fazla kez seçilemez.",
      }));
    }
  });

  it("allows guest details to be corrected without replacing the stored identity number", () => {
    expect(bookingStayFormSchema.safeParse(validEditForm).success).toBe(true);
  });
});
