import { randomUUID } from "node:crypto";

import { count, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { createDatabase, withTenant } from "./client.js";
import { bookingGuests, bookingRooms, bookings, customerProperties, customers, properties, rooms, roomTypes } from "./schema.js";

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

  it("keeps customer profiles tenant-scoped and property links property-scoped", async () => {
    if (!database) throw new Error("DATABASE_URL is required");
    const tenantId = "00000000-0000-4000-8000-000000000002";
    const propertyId = "00000000-0000-4000-8000-000000000003";
    const customerId = randomUUID();

    await withTenant(database.db, { tenantId, propertyId }, async (tx) => {
      await tx.insert(customers).values({ id: customerId, tenantId, firstName: "RLS", lastName: "Test", searchName: "rls test" });
      await tx.insert(customerProperties).values({ tenantId, propertyId, customerId });
    });

    try {
      const [visibleProfiles] = await withTenant(database.db, { tenantId, propertyId }, (tx) => tx.select({ total: count() }).from(customers).where(eq(customers.id, customerId)));
      const [visibleLinks] = await withTenant(database.db, { tenantId, propertyId }, (tx) => tx.select({ total: count() }).from(customerProperties).where(eq(customerProperties.customerId, customerId)));
      const [otherPropertyLinks] = await withTenant(database.db, {
        tenantId,
        propertyId: "00000000-0000-4000-8000-999999999999",
      }, (tx) => tx.select({ total: count() }).from(customerProperties).where(eq(customerProperties.customerId, customerId)));

      expect(visibleProfiles?.total).toBe(1);
      expect(visibleLinks?.total).toBe(1);
      expect(otherPropertyLinks?.total).toBe(0);
    } finally {
      await withTenant(database.db, { tenantId, propertyId }, async (tx) => {
        await tx.delete(customerProperties).where(eq(customerProperties.customerId, customerId));
        await tx.delete(customers).where(eq(customers.id, customerId));
      });
    }
  });

  it("rejects concurrent-safe guest assignments above the room type capacity", async () => {
    if (!database) throw new Error("DATABASE_URL is required");
    const tenantId = "00000000-0000-4000-8000-000000000002";
    const propertyId = "00000000-0000-4000-8000-000000000003";

    await expect(withTenant(database.db, { tenantId, propertyId }, async (tx) => {
      const [room] = await tx.select({ id: rooms.id, adultCapacity: roomTypes.capacityAdults })
        .from(rooms)
        .innerJoin(roomTypes, eq(roomTypes.id, rooms.roomTypeId))
        .where(eq(rooms.propertyId, propertyId))
        .limit(1);
      if (!room) throw new Error("Capacity test requires a seeded room");

      const bookingId = randomUUID();
      await tx.insert(bookings).values({
        id: bookingId,
        tenantId,
        propertyId,
        confirmationCode: `TEST-${bookingId.slice(0, 8)}`,
        status: "confirmed",
      });
      await tx.insert(bookingRooms).values({
        tenantId,
        propertyId,
        bookingId,
        roomId: room.id,
        checkIn: "2099-01-01",
        checkOut: "2099-01-02",
        nightlyRateMinor: 0n,
        occupancyStatus: "confirmed",
      });

      const testCustomers = Array.from({ length: room.adultCapacity + 1 }, (_, index) => ({
        id: randomUUID(),
        tenantId,
        firstName: "Kapasite",
        lastName: `Test ${index}`,
        searchName: `kapasite test ${index}`,
      }));
      await tx.insert(customers).values(testCustomers);
      await tx.insert(bookingGuests).values(testCustomers.map((customer, index) => ({
        tenantId,
        propertyId,
        bookingId,
        roomId: room.id,
        customerId: customer.id,
        isPrimary: index === 0,
        occupancyType: "adult" as const,
        firstName: customer.firstName,
        lastName: customer.lastName,
      })));
    })).rejects.toMatchObject({ cause: { code: "23514" } });
  });
});
