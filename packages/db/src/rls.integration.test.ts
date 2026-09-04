import { count } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { createDatabase, withTenant } from "./client.js";
import { properties } from "./schema.js";

const databaseUrl = process.env.DATABASE_URL;
const integrationSuite = databaseUrl ? describe : describe.skip;
const database = databaseUrl ? createDatabase(databaseUrl) : null;

integrationSuite("tenant row-level security", () => {
  afterAll(async () => database?.client.end());

  it("shows rows only for the active tenant context", async () => {
    if (!database) throw new Error("DATABASE_URL is required");
    const propertyId = "00000000-0000-4000-8000-000000000003";
    const [visible] = await withTenant(database.db, {
      tenantId: "00000000-0000-4000-8000-000000000002",
      propertyId,
    }, (tx) => tx.select({ total: count() }).from(properties));
    const [isolated] = await withTenant(database.db, {
      tenantId: "00000000-0000-4000-8000-999999999999",
      propertyId,
    }, (tx) => tx.select({ total: count() }).from(properties));

    expect(visible?.total).toBe(1);
    expect(isolated?.total).toBe(0);
  });
});
