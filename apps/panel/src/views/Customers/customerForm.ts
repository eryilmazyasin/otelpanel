import { z } from "zod";

export const customerFormSchema = z.object({
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100, "Soyad en fazla 100 karakter olabilir."),
  phone: z.string().trim().max(30, "Telefon numarası en fazla 30 karakter olabilir."),
  email: z.union([z.literal(""), z.email("Geçerli bir e-posta adresi girin.")]),
  identityType: z.enum(["national_id", "passport", "other"]),
  identityNumber: z.string().trim().max(64, "Kimlik veya pasaport numarası en fazla 64 karakter olabilir."),
});

export const createCustomerFormSchema = customerFormSchema.refine(
  (value) => Boolean(value.phone || value.email || value.identityNumber),
  { message: "Telefon, e-posta veya kimlik bilgilerinden en az birini girin.", path: ["phone"] },
);

export const requiresIdentityReplacement = (
  hasStoredIdentity: boolean,
  originalIdentityType: string,
  selectedIdentityType: string,
  replacementIdentityNumber: string,
) => hasStoredIdentity && originalIdentityType !== selectedIdentityType && !replacementIdentityNumber.trim();
