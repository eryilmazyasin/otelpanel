import { describe, expect, it } from "vitest";

import { createDemoRequestSchema } from "./demo-requests.js";

const validRequest = {
  contactName: "Ada Deniz",
  hotelName: "Sahil Otel",
  email: "ADA@EXAMPLE.COM",
  phone: "",
  roomCount: 60,
  message: "Ürün demosu almak istiyorum.",
  website: "",
  contactConsent: true,
};

describe("createDemoRequestSchema", () => {
  it("normalizes a valid demo request", () => {
    expect(createDemoRequestSchema.parse(validRequest).email).toBe("ada@example.com");
  });

  it("rejects invalid contact details and missing contact permission", () => {
    expect(createDemoRequestSchema.safeParse({ ...validRequest, email: "bad" }).success).toBe(false);
    expect(createDemoRequestSchema.safeParse({ ...validRequest, contactConsent: false }).success).toBe(false);
  });
});
