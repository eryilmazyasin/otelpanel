import { describe, expect, it } from "vitest";

import { assertMigrationSafety } from "./migration-safety.js";

describe("production migration safety", () => {
  it("allows development migrations without a backup confirmation", () => {
    expect(() => assertMigrationSafety({ NODE_ENV: "development" })).not.toThrow();
  });

  it("blocks production migrations without an explicit verified-backup confirmation", () => {
    expect(() => assertMigrationSafety({ NODE_ENV: "production" })).toThrow("MIGRATION_BACKUP_CONFIRMED=true");
  });

  it("allows production migrations after backup confirmation", () => {
    expect(() => assertMigrationSafety({ NODE_ENV: "production", MIGRATION_BACKUP_CONFIRMED: "true" })).not.toThrow();
  });
});
