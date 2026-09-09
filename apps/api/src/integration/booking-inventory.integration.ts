import { hash } from "@node-rs/argon2";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import type { FastifyInstance } from "fastify";

import { getCalendarDateInTimeZone } from "@otelpanel/contracts";
import { createDatabase, properties, propertyMemberships, roomHousekeeping, rooms, roomTypes, tenantMemberships, tenants, users } from "@otelpanel/db";

import { buildApp } from "../app.js";

const testDatabaseName = `otelpanel_it_${process.pid}_${Date.now()}`;
const ownerPassword = "Integration123!";
const fixture = {
  tenantId: randomUUID(),
  propertyId: randomUUID(),
  ownerId: randomUUID(),
  roomTypeId: randomUUID(),
  roomIds: [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()] as const,
};

let app: FastifyInstance;
let accessToken = "";
let maintenanceDatabase: ReturnType<typeof createDatabase> | undefined;

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

const authHeaders = () => ({ authorization: `Bearer ${accessToken}` });
const mutationHeaders = () => ({ ...authHeaders(), "idempotency-key": randomUUID() });

const createBooking = async (roomIds: string[], checkIn: string, checkOut: string, identityNumber?: string) => {
  const response = await app.inject({
    method: "POST",
    url: "/v1/bookings",
    headers: mutationHeaders(),
    payload: {
      propertyId: fixture.propertyId,
      currency: "TRY",
      source: "integration-test",
      rooms: roomIds.map((roomId) => ({ roomId, checkIn, checkOut, nightlyRateMinor: "0" })),
      primaryGuest: {
        roomId: roomIds[0],
        occupancyType: "adult",
        firstName: "Test",
        lastName: randomUUID().slice(0, 8),
        ...(identityNumber ? { identityType: "passport", identityNumber } : {}),
      },
      additionalGuests: roomIds.slice(1).map((roomId) => ({
        roomId,
        occupancyType: "adult",
        firstName: "Ek",
        lastName: randomUUID().slice(0, 8),
      })),
    },
  });
  return { response, body: response.json() as { data: { id: string; version: number; rooms: Array<{ id: string; roomId: string }> }; error?: { message: string } } };
};

const runBookingAction = (bookingId: string, action: "cancel" | "no-show" | "check-in" | "check-out", version: number) => app.inject({
  method: "POST",
  url: `/v1/bookings/${bookingId}/${action}`,
  headers: mutationHeaders(),
  payload: action === "cancel" ? { version, cancellationReason: "guest_request" } : { version },
});

beforeAll(async () => {
  const sourceAdminUrl = process.env.DATABASE_ADMIN_URL;
  const sourceAppUrl = process.env.DATABASE_URL;
  if (!sourceAdminUrl || !sourceAppUrl) throw new Error("DATABASE_ADMIN_URL and DATABASE_URL are required for integration tests.");
  const adminUrl = new URL(sourceAdminUrl);
  const appUrl = new URL(sourceAppUrl);
  if (!["localhost", "127.0.0.1", "::1"].includes(adminUrl.hostname) || adminUrl.hostname !== appUrl.hostname) {
    throw new Error("Integration tests only run against a local PostgreSQL server.");
  }

  const maintenanceUrl = new URL(adminUrl);
  maintenanceUrl.pathname = "/postgres";
  maintenanceDatabase = createDatabase(maintenanceUrl.toString());
  // Every run owns a unique database name, so cleanup can never target development data.
  await maintenanceDatabase.client.unsafe(`CREATE DATABASE "${testDatabaseName}"`);

  adminUrl.pathname = `/${testDatabaseName}`;
  appUrl.pathname = `/${testDatabaseName}`;
  const fixtureDatabase = createDatabase(adminUrl.toString());
  try {
    await migrate(fixtureDatabase.db, {
      migrationsFolder: new URL("../../../../packages/db/migrations/generated", import.meta.url).pathname,
    });
    const passwordHash = await hash(ownerPassword);
    await fixtureDatabase.db.insert(tenants).values({ id: fixture.tenantId, name: "Integration Test", slug: testDatabaseName });
    await fixtureDatabase.db.insert(users).values({ id: fixture.ownerId, name: "Test Sahibi", username: `${testDatabaseName}.owner`, passwordHash });
    await fixtureDatabase.db.insert(tenantMemberships).values({ tenantId: fixture.tenantId, userId: fixture.ownerId, role: "owner" });
    await fixtureDatabase.db.insert(properties).values({ id: fixture.propertyId, tenantId: fixture.tenantId, name: "Test Oteli", timezone: "Europe/Istanbul", businessDayCutoff: "04:00:00", currency: "TRY" });
    await fixtureDatabase.db.insert(propertyMemberships).values({ tenantId: fixture.tenantId, propertyId: fixture.propertyId, userId: fixture.ownerId, role: "owner" });
    await fixtureDatabase.db.insert(roomTypes).values({ id: fixture.roomTypeId, tenantId: fixture.tenantId, propertyId: fixture.propertyId, name: "Standart", capacityAdults: 2, capacityChildren: 1, defaultNightlyRateMinor: 0n });
    await fixtureDatabase.db.insert(rooms).values(fixture.roomIds.map((id, index) => ({ id, tenantId: fixture.tenantId, propertyId: fixture.propertyId, roomTypeId: fixture.roomTypeId, name: `${101 + index}` })));
    await fixtureDatabase.db.insert(roomHousekeeping).values(fixture.roomIds.map((roomId) => ({ tenantId: fixture.tenantId, propertyId: fixture.propertyId, roomId, status: "clean" as const, changedBy: fixture.ownerId })));
  } finally {
    await fixtureDatabase.client.end();
  }

  process.env.NODE_ENV = "test";
  process.env.DATABASE_ADMIN_URL = adminUrl.toString();
  process.env.DATABASE_URL = appUrl.toString();
  process.env.JWT_ACCESS_SECRET = "integration-access-secret-at-least-32-characters";
  process.env.JWT_REFRESH_SECRET = "integration-refresh-secret-at-least-32-characters";
  process.env.PII_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  app = await buildApp();

  const loginResponse = await app.inject({
    method: "POST",
    url: "/v1/auth/login",
    payload: { username: `${testDatabaseName}.owner`, password: ownerPassword },
  });
  expect(loginResponse.statusCode).toBe(200);
  accessToken = (loginResponse.json() as { data: { accessToken: string } }).data.accessToken;
}, 120_000);

afterAll(async () => {
  if (app) await app.close();
  if (maintenanceDatabase) {
    await maintenanceDatabase.client.unsafe(`DROP DATABASE IF EXISTS "${testDatabaseName}" WITH (FORCE)`);
    await maintenanceDatabase.client.end();
  }
}, 120_000);

describe("booking inventory integration", () => {
  const today = getCalendarDateInTimeZone(new Date(), "Europe/Istanbul");

  it("blocks overlaps atomically, permits adjacent stays, and releases every room after cancellation", async () => {
    const checkIn = addDays(today, 10);
    const checkOut = addDays(today, 12);
    const first = await createBooking([fixture.roomIds[0]], checkIn, checkOut);
    expect(first.response.statusCode).toBe(201);

    const overlappingMultiRoom = await createBooking([fixture.roomIds[0], fixture.roomIds[1]], addDays(today, 11), addDays(today, 13));
    expect(overlappingMultiRoom.response.statusCode).toBe(409);
    expect(overlappingMultiRoom.body.error?.message).toContain("müsait değil");

    const untouchedSecondRoom = await createBooking([fixture.roomIds[1]], checkIn, checkOut);
    expect(untouchedSecondRoom.response.statusCode).toBe(201);
    const adjacent = await createBooking([fixture.roomIds[0]], checkOut, addDays(today, 14));
    expect(adjacent.response.statusCode).toBe(201);

    const cancelled = await runBookingAction(first.body.data.id, "cancel", first.body.data.version);
    expect(cancelled.statusCode).toBe(200);
    const released = await createBooking([fixture.roomIds[0]], checkIn, checkOut);
    expect(released.response.statusCode).toBe(201);
  });

  it("releases inventory after no-show and check-out", async () => {
    const checkIn = addDays(today, -4);
    const checkOut = addDays(today, -2);
    const noShowBooking = await createBooking([fixture.roomIds[2]], checkIn, checkOut);
    expect(noShowBooking.response.statusCode).toBe(201);
    expect((await runBookingAction(noShowBooking.body.data.id, "no-show", noShowBooking.body.data.version)).statusCode).toBe(200);
    expect((await createBooking([fixture.roomIds[2]], checkIn, checkOut)).response.statusCode).toBe(201);

    const departingBooking = await createBooking([fixture.roomIds[3]], checkIn, checkOut, `P-${randomUUID()}`);
    expect(departingBooking.response.statusCode).toBe(201);
    const checkedIn = await runBookingAction(departingBooking.body.data.id, "check-in", departingBooking.body.data.version);
    expect(checkedIn.statusCode).toBe(200);
    const checkedInVersion = (checkedIn.json() as { data: { version: number } }).data.version;
    expect((await runBookingAction(departingBooking.body.data.id, "check-out", checkedInVersion)).statusCode).toBe(200);
    expect((await createBooking([fixture.roomIds[3]], checkIn, checkOut)).response.statusCode).toBe(201);
  });

  it("blocks sales on an out-of-service interval and releases it after cancellation", async () => {
    const startsOn = addDays(today, 20);
    const endsOn = addDays(today, 22);
    const salesOut = await app.inject({ method: "POST", url: `/v1/rooms/${fixture.roomIds[4]}/out-of-service`, headers: authHeaders(), payload: { startsOn, endsOn, reason: "Planlı bakım" } });
    expect(salesOut.statusCode).toBe(201);
    expect((await createBooking([fixture.roomIds[4]], startsOn, endsOn)).response.statusCode).toBe(409);

    const salesOutId = (salesOut.json() as { data: { id: string } }).data.id;
    expect((await app.inject({ method: "DELETE", url: `/v1/rooms/out-of-service/${salesOutId}`, headers: authHeaders() })).statusCode).toBe(200);
    expect((await createBooking([fixture.roomIds[4]], startsOn, endsOn)).response.statusCode).toBe(201);
  });

  it("rejects room moves and stay extensions that conflict with active reservations", async () => {
    const activeCheckIn = addDays(today, -1);
    const activeCheckOut = addDays(today, 3);
    const active = await createBooking([fixture.roomIds[5]], activeCheckIn, activeCheckOut, `P-${randomUUID()}`);
    expect(active.response.statusCode).toBe(201);
    const checkedIn = await runBookingAction(active.body.data.id, "check-in", active.body.data.version);
    expect(checkedIn.statusCode).toBe(200);
    const checkedInVersion = (checkedIn.json() as { data: { version: number } }).data.version;

    expect((await createBooking([fixture.roomIds[6]], addDays(today, 1), addDays(today, 5))).response.statusCode).toBe(201);
    const move = await app.inject({
      method: "POST",
      url: `/v1/bookings/${active.body.data.id}/move-room`,
      headers: mutationHeaders(),
      payload: { version: checkedInVersion, bookingRoomId: active.body.data.rooms[0]?.id, targetRoomId: fixture.roomIds[6], reason: "operational" },
    });
    expect(move.statusCode).toBe(409);

    expect((await createBooking([fixture.roomIds[5]], addDays(today, 3), addDays(today, 6))).response.statusCode).toBe(201);
    const extension = await app.inject({
      method: "POST",
      url: `/v1/bookings/${active.body.data.id}/extend`,
      headers: mutationHeaders(),
      payload: { version: checkedInVersion, rooms: [{ bookingRoomId: active.body.data.rooms[0]?.id, checkOut: addDays(today, 5), nightlyRateMinor: "0", confirmZeroRate: true }] },
    });
    expect(extension.statusCode).toBe(409);
  });
});
