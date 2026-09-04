import { z } from "zod";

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
  rooms: z.array(reservationRoomFormSchema).min(1, "En az bir oda ekleyin."),
};

export const reservationFormSchema = z.object({
  status: z.enum(["confirmed", "tentative"]),
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir.").optional(),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir.").optional(),
  ...stayFields,
});

export const bookingStayFormSchema = z.object({
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."),
  email: z.union([z.literal(""), z.email("E-posta geçersiz.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir."),
  ...stayFields,
});
