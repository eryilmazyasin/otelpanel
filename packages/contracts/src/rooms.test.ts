import { describe, expect, it } from "vitest";

import { createRoomOutOfServiceSchema } from "./rooms.js";

describe("createRoomOutOfServiceSchema", () => {
  it("accepts a valid half-open date range and trims its reason", () => {
    expect(createRoomOutOfServiceSchema.parse({
      startsOn: "2026-09-10",
      endsOn: "2026-09-12",
      reason: "  Klima bakımı  ",
    })).toEqual({ startsOn: "2026-09-10", endsOn: "2026-09-12", reason: "Klima bakımı" });
  });

  it("rejects an empty reason and a non-positive date range", () => {
    expect(createRoomOutOfServiceSchema.safeParse({ startsOn: "2026-09-10", endsOn: "2026-09-10", reason: "Bakım" }).success).toBe(false);
    expect(createRoomOutOfServiceSchema.safeParse({ startsOn: "2026-09-10", endsOn: "2026-09-12", reason: " " }).success).toBe(false);
  });
});
