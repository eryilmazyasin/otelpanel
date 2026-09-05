import { describe, expect, it } from "vitest";

import { createCustomerFormSchema, customerFormSchema, requiresIdentityReplacement } from "./customerForm.js";

const validForm = {
  firstName: "Ayşe",
  lastName: "Yılmaz",
  phone: "05550000000",
  email: "ayse@example.com",
  identityType: "national_id",
  identityNumber: "",
} as const;

describe("customer form validation", () => {
  it("allows contact details to be updated without replacing the encrypted identity", () => {
    expect(customerFormSchema.safeParse(validForm).success).toBe(true);
  });

  it("requires a name and validates optional email when provided", () => {
    const result = customerFormSchema.safeParse({ ...validForm, firstName: "", email: "yanlis" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ path: ["firstName"], message: "Ad zorunludur." }),
        expect.objectContaining({ path: ["email"], message: "Geçerli bir e-posta adresi girin." }),
      ]));
    }
  });

  it("requires at least one reliable matching field for a manually created customer", () => {
    const result = createCustomerFormSchema.safeParse({ ...validForm, phone: "", email: "", identityNumber: "" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toContainEqual(expect.objectContaining({
        path: ["phone"],
        message: "Telefon, e-posta veya kimlik bilgilerinden en az birini girin.",
      }));
    }
  });

  it("requires a replacement number when a stored document type changes", () => {
    expect(requiresIdentityReplacement(true, "national_id", "passport", "")).toBe(true);
    expect(requiresIdentityReplacement(true, "national_id", "passport", "P123456")).toBe(false);
    expect(requiresIdentityReplacement(true, "national_id", "national_id", "")).toBe(false);
  });
});
