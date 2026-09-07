import { describe, expect, it } from "vitest";

import { folioChargeCategoryLabels, folioChargeCategoryOptions } from "./folioChargeCategory.js";

describe("folio charge categories", () => {
  it("offers only manually applicable extra categories", () => {
    expect(folioChargeCategoryLabels).toEqual({ minibar: "Minibar", restaurant: "Restoran", other: "Diğer" });
    expect(folioChargeCategoryOptions.map((option) => option.value)).toEqual(["minibar", "restaurant", "other"]);
  });
});
