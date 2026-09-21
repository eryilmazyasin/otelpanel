import { hash } from "@node-rs/argon2";
import { eq } from "drizzle-orm";

import { createDatabase } from "./client.js";
import { assertSeedAllowed } from "./seed-policy.js";
import {
  properties,
  propertyMemberships,
  roomHousekeeping,
  rooms,
  roomTypes,
  tenantMemberships,
  tenants,
  users,
} from "./schema.js";

const databaseUrl = process.env.DATABASE_ADMIN_URL;

assertSeedAllowed(process.env.NODE_ENV);

if (!databaseUrl) {
  throw new Error("DATABASE_ADMIN_URL is required");
}

const ids = {
  user: "00000000-0000-4000-8000-000000000001",
  tenant: "00000000-0000-4000-8000-000000000002",
  property: "00000000-0000-4000-8000-000000000003",
  standardType: "00000000-0000-4000-8000-000000000004",
  suiteType: "00000000-0000-4000-8000-000000000005",
} as const;

const { client, db } = createDatabase(databaseUrl);

try {
  const passwordHash = await hash("Demo1234!");

  await db.insert(users).values({ id: ids.user, username: "demo@otelpanel.local", email: "demo@otelpanel.local", name: "Demo Yönetici", passwordHash }).onConflictDoNothing();
  await db.insert(tenants).values({ id: ids.tenant, name: "Örnek Konaklama", slug: "ornek-konaklama" }).onConflictDoNothing();
  await db.insert(tenantMemberships).values({ tenantId: ids.tenant, userId: ids.user, role: "owner" }).onConflictDoNothing();
  await db.insert(properties).values({ id: ids.property, tenantId: ids.tenant, name: "Örnek Otel" }).onConflictDoNothing();
  await db.insert(propertyMemberships).values({ tenantId: ids.tenant, propertyId: ids.property, userId: ids.user, role: "owner" }).onConflictDoNothing();
  await db.insert(roomTypes).values([
    { id: ids.standardType, tenantId: ids.tenant, propertyId: ids.property, name: "Standart", capacityAdults: 2 },
    { id: ids.suiteType, tenantId: ids.tenant, propertyId: ids.property, name: "Suite", capacityAdults: 3, capacityChildren: 1 },
  ]).onConflictDoNothing();

  const roomRows = [
    { name: "101", floor: "1", roomTypeId: ids.standardType },
    { name: "102", floor: "1", roomTypeId: ids.standardType },
    { name: "201", floor: "2", roomTypeId: ids.suiteType },
    { name: "202", floor: "2", roomTypeId: ids.suiteType },
  ];

  for (const room of roomRows) {
    const [existingRoom] = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.name, room.name)).limit(1);
    const [createdRoom] = existingRoom ? [existingRoom] : await db.insert(rooms).values({
      tenantId: ids.tenant,
      propertyId: ids.property,
      ...room,
    }).returning({ id: rooms.id });

    if (createdRoom) {
      await db.insert(roomHousekeeping).values({
        tenantId: ids.tenant,
        propertyId: ids.property,
        roomId: createdRoom.id,
        status: "clean",
        changedBy: ids.user,
      }).onConflictDoNothing();
    }
  }

  console.info("Seed complete: demo@otelpanel.local / Demo1234!");
} finally {
  await client.end();
}
