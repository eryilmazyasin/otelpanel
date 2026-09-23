import { hash } from "@node-rs/argon2";
import { sql } from "drizzle-orm";

import { createDatabase } from "./client.js";
import { properties, propertyMemberships, tenantMemberships, tenants, users } from "./schema.js";

export type OwnerProvisioningInput = {
  tenantName: string;
  propertyName: string;
  ownerName: string;
  ownerUsername: string;
  ownerPassword: string;
  timezone: string;
  currency: string;
  businessDayCutoff: string;
};

export type ValidatedOwnerProvisioningInput = OwnerProvisioningInput & { slug: string };

const slugify = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const validateOwnerProvisioningInput = (input: OwnerProvisioningInput): ValidatedOwnerProvisioningInput => {
  for (const [field, max] of [["tenantName", 200], ["propertyName", 200], ["ownerName", 200], ["ownerUsername", 100]] as const) {
    if (!input[field].trim()) throw new Error(`${field} is required.`);
    if (input[field].trim().length > max) throw new Error(`${field} is too long.`);
  }
  if (input.ownerPassword.length < 12 || input.ownerPassword.length > 128 || !/[A-Z]/.test(input.ownerPassword) || !/[a-z]/.test(input.ownerPassword) || !/[0-9]/.test(input.ownerPassword)) {
    throw new Error("ownerPassword must be 12-128 characters and contain upper, lower, and number characters.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.ownerUsername.trim()) && input.ownerUsername.trim().length < 3) {
    throw new Error("ownerUsername must be at least 3 characters or a valid email address.");
  }
  if (!/^\d{2}:\d{2}$/.test(input.businessDayCutoff) || Number(input.businessDayCutoff.slice(0, 2)) > 23 || Number(input.businessDayCutoff.slice(3)) > 59) {
    throw new Error("businessDayCutoff must be HH:MM.");
  }
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error("currency must be a three-letter uppercase code.");
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: input.timezone }).format();
  } catch {
    throw new Error("timezone must be a valid IANA timezone.");
  }
  const slug = slugify(input.tenantName);
  if (!slug) throw new Error("tenantName must contain letters or numbers.");
  return { ...input, tenantName: input.tenantName.trim(), propertyName: input.propertyName.trim(), ownerName: input.ownerName.trim(), ownerUsername: input.ownerUsername.trim().toLowerCase(), slug };
};

export const redactOwnerProvisioningErrorMessage = (error: unknown, password: string) => {
  const message = error instanceof Error ? error.message : "unknown error";
  return password ? message.replaceAll(password, "[redacted]") : message;
};

export const createOwnerProvisioning = async ({ databaseUrl, input, requireEmptyDatabase = false }: { databaseUrl: string; input: ValidatedOwnerProvisioningInput; requireEmptyDatabase?: boolean }) => {
  const { client, db } = createDatabase(databaseUrl);
  try {
    const passwordHash = await hash(input.ownerPassword);
    return await db.transaction(async (tx) => {
      // Bootstrap and repeatable provisioning share one lock so neither can observe a stale tenant count.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('otelpanel:customer-provisioning', 0))`);
      if (requireEmptyDatabase) {
        const [existingTenant] = await tx.select({ id: tenants.id }).from(tenants).limit(1);
        if (existingTenant) throw new Error("Owner bootstrap requires an empty database; at least one tenant already exists.");
      }

      const [existingTenant] = await tx.select({ id: tenants.id }).from(tenants).where(sql`${tenants.slug} = ${input.slug}`).limit(1);
      if (existingTenant) throw new Error(`A tenant with slug "${input.slug}" already exists.`);
      const [existingUser] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${input.ownerUsername} or lower(${users.email}) = ${input.ownerUsername}`).limit(1);
      if (existingUser) throw new Error("An owner with that username or email already exists.");

      const [tenant] = await tx.insert(tenants).values({ name: input.tenantName, slug: input.slug }).returning({ id: tenants.id });
      if (!tenant) throw new Error("Owner provisioning could not create the tenant.");
      const [property] = await tx.insert(properties).values({ tenantId: tenant.id, name: input.propertyName, timezone: input.timezone, currency: input.currency, businessDayCutoff: `${input.businessDayCutoff}:00` }).returning({ id: properties.id });
      if (!property) throw new Error("Owner provisioning could not create the property.");
      const [user] = await tx.insert(users).values({ username: input.ownerUsername, email: input.ownerUsername.includes("@") ? input.ownerUsername : null, name: input.ownerName, passwordHash, mustChangePassword: true }).returning({ id: users.id });
      if (!user) throw new Error("Owner provisioning could not create the owner.");
      await tx.insert(tenantMemberships).values({ tenantId: tenant.id, userId: user.id, role: "owner" });
      await tx.insert(propertyMemberships).values({ tenantId: tenant.id, propertyId: property.id, userId: user.id, role: "owner" });

      return { tenantId: tenant.id, tenantName: input.tenantName, propertyId: property.id, propertyName: input.propertyName, ownerId: user.id, ownerUsername: input.ownerUsername };
    });
  } finally {
    await client.end();
  }
};
