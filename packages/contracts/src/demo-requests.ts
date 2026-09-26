import { z } from "zod";

export const createDemoRequestSchema = z.object({
  contactName: z.string().trim().min(2, "Adınızı girin.").max(120),
  hotelName: z.string().trim().min(2, "Otel adını girin.").max(200),
  email: z.email("Geçerli bir e-posta adresi girin.").max(320).transform((value) => value.toLowerCase()),
  phone: z.string().trim().max(30).optional(),
  roomCount: z.number().int().min(1).max(500).nullable().optional(),
  message: z.string().trim().max(1000).optional(),
  website: z.string().max(200).optional(),
  contactConsent: z.literal(true, "Demo talebi için iletişim izni gereklidir."),
}).strict();

export type CreateDemoRequestInput = z.input<typeof createDemoRequestSchema>;
