import { z } from "zod";

export const reservationFormSchema = z.object({
  firstName: z.string().trim().min(1, "Ad zorunludur."),
  lastName: z.string().trim().min(1, "Soyad zorunludur."),
  phone: z.string().trim().optional(),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityNumber: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  rooms: z.array(z.object({
    roomId: z.string().min(1, "Oda seçin."),
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    nightlyRate: z.coerce.number().nonnegative(),
  })).min(1),
});
