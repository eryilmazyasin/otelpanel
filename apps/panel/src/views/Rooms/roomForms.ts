import { z } from "zod";

export const roomTypeFormSchema = z.object({
  name: z.string().trim().min(1, "Oda tipi adı zorunludur.").max(120),
  capacityAdults: z.number().int().min(1, "En az bir yetişkin kapasitesi girin.").max(20),
  capacityChildren: z.number().int().min(0).max(20),
  defaultNightlyRate: z.number({ error: "Geçerli bir gecelik fiyat girin." }).nonnegative("Gecelik fiyat negatif olamaz."),
});

export const roomFormSchema = z.object({
  name: z.string().trim().min(1, "Oda adı veya numarası zorunludur.").max(80),
  floor: z.string().trim().max(30),
  roomTypeId: z.string().uuid("Bir oda tipi seçin."),
});
