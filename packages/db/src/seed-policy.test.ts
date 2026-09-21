import { describe, expect, it } from "vitest";

import { assertSeedAllowed } from "./seed-policy.js";

describe("demo seed policy", () => {
  it("rejects production before database setup", () => {
    expect(() => assertSeedAllowed("production")).toThrow(/disabled.*production/i);
  });

  it("allows non-production environments", () => {
    expect(() => assertSeedAllowed("development")).not.toThrow();
    expect(() => assertSeedAllowed(undefined)).not.toThrow();
  });
});
