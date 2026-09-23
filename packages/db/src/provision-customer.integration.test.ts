import { randomUUID } from "node:crypto";

import { count, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { createDatabase } from "./client.js";
import { createOwnerProvisioning, validateOwnerProvisioningInput } from "./owner-provisioning.js";
import { properties, propertyMemberships, tenantMemberships, tenants, users } from "./schema.js";

const databaseUrl = process.env.DATABASE_ADMIN_URL;
const integrationSuite = databaseUrl ? describe : describe.skip;
const database = databaseUrl ? createDatabase(databaseUrl) : null;

integrationSuite("customer provisioning", () => {
  afterAll(async () => database?.client.end());

  it("creates one property for an additional tenant and rolls back a duplicate owner failure", async () => {
    if (!database || !databaseUrl) throw new Error("DATABASE_ADMIN_URL is required");
    const identifier = randomUUID();
    const ownerUsername = `provision-${identifier}@example.test`;
    const input = validateOwnerProvisioningInput({
      tenantName: `Provisioning ${identifier}`,
      propertyName: "İlk Tesis",
      ownerName: "Provisioning Owner",
      ownerUsername,
      ownerPassword: "StrongOwner123",
      timezone: "Europe/Istanbul",
      currency: "TRY",
      businessDayCutoff: "04:00",
    });
    const duplicateInput = validateOwnerProvisioningInput({ ...input, tenantName: `Duplicate ${identifier}` });
    let result: Awaited<ReturnType<typeof createOwnerProvisioning>> | undefined;

    try {
      result = await createOwnerProvisioning({ databaseUrl, input });
      const [propertyCount] = await database.db.select({ total: count() }).from(properties).where(eq(properties.tenantId, result.tenantId));
      expect(propertyCount?.total).toBe(1);
      const [owner] = await database.db.select({ mustChangePassword: users.mustChangePassword }).from(users).where(eq(users.id, result.ownerId));
      expect(owner?.mustChangePassword).toBe(true);

      await expect(createOwnerProvisioning({ databaseUrl, input: duplicateInput })).rejects.toThrow(/username or email already exists/i);
      const [duplicateTenantCount] = await database.db.select({ total: count() }).from(tenants).where(eq(tenants.slug, duplicateInput.slug));
      expect(duplicateTenantCount?.total).toBe(0);
    } finally {
      const provisioned = result;
      if (provisioned) {
        await database.db.transaction(async (tx) => {
          await tx.delete(propertyMemberships).where(eq(propertyMemberships.tenantId, provisioned.tenantId));
          await tx.delete(tenantMemberships).where(eq(tenantMemberships.tenantId, provisioned.tenantId));
          await tx.delete(properties).where(eq(properties.tenantId, provisioned.tenantId));
          await tx.delete(users).where(eq(users.id, provisioned.ownerId));
          await tx.delete(tenants).where(eq(tenants.id, provisioned.tenantId));
        });
      }
    }
  });
});
