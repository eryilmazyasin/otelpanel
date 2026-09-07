import { describe, expect, it } from "vitest";

import { updatePropertyOperationsSchema } from "./properties.js";

describe("updatePropertyOperationsSchema", () => {
  it("accepts a valid hour and minute", () => {
    expect(updatePropertyOperationsSchema.parse({ businessDayCutoff: "04:30" })).toEqual({ businessDayCutoff: "04:30" });
  });

  it("rejects invalid or second-level values", () => {
    expect(updatePropertyOperationsSchema.safeParse({ businessDayCutoff: "24:00" }).success).toBe(false);
    expect(updatePropertyOperationsSchema.safeParse({ businessDayCutoff: "04:30:00" }).success).toBe(false);
  });
});
