import { z } from "zod";

import { bookingSourceSchema } from "@otelpanel/contracts";

const reservationRoomFormSchema = z.object({
    roomId: z.string().min(1, "Oda seçin."),
    checkIn: z.iso.date({ error: "Geçerli bir giriş tarihi seçin." }),
    checkOut: z.iso.date({ error: "Geçerli bir çıkış tarihi seçin." }),
    nightlyRate: z.number({ error: "Geçerli bir gecelik fiyat girin." }).nonnegative("Gecelik fiyat negatif olamaz."),
  }).refine((room) => room.checkOut > room.checkIn, {
    message: "Çıkış tarihi giriş tarihinden sonra olmalıdır.",
    path: ["checkOut"],
  });

const stayFields = {
  notes: z.string().trim().max(2000, "Resepsiyon notu en fazla 2000 karakter olabilir.").optional(),
  isImportantNote: z.boolean().default(false),
  rooms: z.array(reservationRoomFormSchema).min(1, "En az bir oda ekleyin."),
};

const additionalGuestFormSchema = z.object({
  customerId: z.string().optional(),
  roomId: z.string().min(1, "Konaklayanın kalacağı odayı seçin."),
  occupancyType: z.enum(["adult", "child"]),
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir.").optional(),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
});

const bookingGuestEditFormSchema = z.object({
  id: z.string().min(1),
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir."),
});

export const reservationFormSchema = z.object({
  source: bookingSourceSchema.default("direct"),
  customerId: z.string().optional(),
  primaryRoomId: z.string().min(1, "Ana misafirin kalacağı odayı seçin."),
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir.").optional(),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
  additionalGuests: z.array(additionalGuestFormSchema).max(30, "En fazla 30 ek konaklayan eklenebilir."),
  ...stayFields,
}).superRefine((value, context) => {
  const roomIds = new Set(value.rooms.map((room) => room.roomId));
  value.rooms.forEach((room, index) => {
    if (value.rooms.some((candidate, candidateIndex) => candidateIndex < index && candidate.roomId === room.roomId)) {
      context.addIssue({ code: "custom", message: "Aynı oda birden fazla kez seçilemez.", path: ["rooms", index, "roomId"] });
    }
  });
  if (!roomIds.has(value.primaryRoomId)) {
    context.addIssue({ code: "custom", message: "Ana misafir rezervasyondaki odalardan birine atanmalıdır.", path: ["primaryRoomId"] });
  }
  if (value.isImportantNote && !value.notes) {
    context.addIssue({ code: "custom", message: "Önemli olarak işaretlemek için resepsiyon notu girin.", path: ["notes"] });
  }
  value.additionalGuests.forEach((guest, index) => {
    if (!roomIds.has(guest.roomId)) {
      context.addIssue({ code: "custom", message: "Konaklayan rezervasyondaki odalardan birine atanmalıdır.", path: ["additionalGuests", index, "roomId"] });
    }
  });
});

export const bookingStayFormSchema = z.object({
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir."),
  additionalGuests: z.array(bookingGuestEditFormSchema),
  ...stayFields,
}).refine((value) => !value.isImportantNote || Boolean(value.notes), {
  message: "Önemli olarak işaretlemek için resepsiyon notu girin.",
  path: ["notes"],
});
