import { describe, expect, it } from "vitest";

import { folioPaymentMethodLabels, folioPaymentMethodOptions } from "./folioPaymentMethod.js";

describe("folio payment methods", () => {
  it("provides a readable label for every supported payment method", () => {
    expect(folioPaymentMethodLabels).toEqual({
      cash: "Nakit",
      credit_card: "Kredi / banka kartı",
      bank_transfer: "Banka havalesi",
      other: "Diğer",
    });
    expect(folioPaymentMethodOptions).toHaveLength(4);
  });
});
