import { hash } from "@node-rs/argon2";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import type { FastifyInstance } from "fastify";

import { getBusinessDate, type BookingSource } from "@otelpanel/contracts";
import { createDatabase, demoRequests, properties, propertyMemberships, roomHousekeeping, rooms, roomTypes, tenantMemberships, tenants, users } from "@otelpanel/db";
import { eq } from "drizzle-orm";

import { buildApp } from "../app.js";

const testDatabaseName = `otelpanel_it_${process.pid}_${Date.now()}`;
const ownerPassword = "Integration123!";
const fixtureTimeZone = "Europe/Istanbul";
const fixtureBusinessDayCutoff = "04:00:00";
const fixture = {
  tenantId: randomUUID(),
  propertyId: randomUUID(),
  secondaryPropertyId: randomUUID(),
  ownerId: randomUUID(),
  roomTypeId: randomUUID(),
  deluxeRoomTypeId: randomUUID(),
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

const login = async (username: string, password: string, clientIp?: string) => {
  const response = await app.inject({ method: "POST", url: "/v1/auth/login", ...(clientIp ? { headers: { "x-forwarded-for": clientIp } } : {}), payload: { username, password } });
  const setCookie = response.headers["set-cookie"];
  const cookieHeader = (Array.isArray(setCookie) ? setCookie[0] : setCookie)?.split(";")[0] ?? "";
  const body = response.json() as { data?: { accessToken: string; mustChangePassword: boolean }; error?: { code: string; message: string } };
  return { response, accessToken: body.data?.accessToken ?? "", mustChangePassword: body.data?.mustChangePassword, cookieHeader, error: body.error };
};

const createStaffMember = async (username: string, password: string, role: "manager" | "reception" | "housekeeping") => {
  const response = await app.inject({
    method: "POST",
    url: `/v1/properties/${fixture.propertyId}/members`,
    headers: authHeaders(),
    payload: { name: `Test ${role}`, username, password, role },
  });
  return { response, body: response.json() as { data: { userId: string }; error?: { message: string } } };
};

const createBooking = async (roomIds: string[], checkIn: string, checkOut: string, identityNumber?: string, nightlyRateMinor = "0", notes?: string, isImportantNote = false, source: BookingSource = "direct", clientIp?: string) => {
  const response = await app.inject({
    method: "POST",
    url: "/v1/bookings",
    headers: { ...mutationHeaders(), ...(clientIp ? { "x-forwarded-for": clientIp } : {}) },
    payload: {
      propertyId: fixture.propertyId,
      currency: "TRY",
      source,
      notes,
      isImportantNote,
      rooms: roomIds.map((roomId) => ({ roomId, checkIn, checkOut, nightlyRateMinor })),
      primaryGuest: {
        roomId: roomIds[0],
        occupancyType: "adult",
        firstName: "Test",
        lastName: randomUUID().slice(0, 8),
        phone: "05550000000",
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
  return { response, body: response.json() as { data: { id: string; version: number; confirmationCode: string; folioId: string; rooms: Array<{ id: string; roomId: string }> }; error?: { message: string } } };
};

const runBookingAction = (bookingId: string, action: "cancel" | "no-show" | "check-in" | "check-out", version: number) => app.inject({
  method: "POST",
  url: `/v1/bookings/${bookingId}/${action}`,
  headers: mutationHeaders(),
  payload: action === "cancel"
    ? { version, cancellationReason: "guest_request", folioDisposition: "keep_room_charges" }
    : action === "no-show"
      ? { version, folioDisposition: "keep_room_charges" }
      : { version },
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
    await fixtureDatabase.db.insert(properties).values({ id: fixture.propertyId, tenantId: fixture.tenantId, name: "Test Oteli", timezone: fixtureTimeZone, businessDayCutoff: fixtureBusinessDayCutoff, currency: "TRY" });
    await fixtureDatabase.db.insert(properties).values({ id: fixture.secondaryPropertyId, tenantId: fixture.tenantId, name: "Diğer Test Oteli", timezone: fixtureTimeZone, businessDayCutoff: fixtureBusinessDayCutoff, currency: "TRY" });
    await fixtureDatabase.db.insert(propertyMemberships).values({ tenantId: fixture.tenantId, propertyId: fixture.propertyId, userId: fixture.ownerId, role: "owner" });
    await fixtureDatabase.db.insert(roomTypes).values({ id: fixture.roomTypeId, tenantId: fixture.tenantId, propertyId: fixture.propertyId, name: "Standart", capacityAdults: 2, capacityChildren: 1, defaultNightlyRateMinor: 0n });
    await fixtureDatabase.db.insert(roomTypes).values({ id: fixture.deluxeRoomTypeId, tenantId: fixture.tenantId, propertyId: fixture.propertyId, name: "Deluxe", capacityAdults: 2, capacityChildren: 1, defaultNightlyRateMinor: 10_000n });
    await fixtureDatabase.db.insert(rooms).values(fixture.roomIds.map((id, index) => ({ id, tenantId: fixture.tenantId, propertyId: fixture.propertyId, roomTypeId: index === 6 ? fixture.deluxeRoomTypeId : fixture.roomTypeId, name: `${101 + index}` })));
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
  process.env.INTEGRATION_CREDENTIAL_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64");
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

describe("public demo request integration", () => {
  it("stores a valid inquiry without creating a tenant or sending email", async () => {
    const email = `demo-${randomUUID()}@example.test`;
    const response = await app.inject({
      method: "POST",
      url: "/v1/demo-requests",
      payload: {
        contactName: "Test Contact",
        hotelName: "Test Hotel",
        email,
        roomCount: 60,
        contactConsent: true,
        website: "",
      },
    });
    expect(response.statusCode).toBe(202);
    expect(response.json().data).toEqual({ accepted: true });
    const rows = await app.authDb.select().from(demoRequests).where(eq(demoRequests.email, email));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ contactName: "Test Contact", hotelName: "Test Hotel", roomCount: 60 });
  });
});

describe("booking inventory integration", () => {
  // Integration dates must follow the same hotel business day as the API, including the post-midnight cutoff window.
  const today = getBusinessDate(new Date(), fixtureTimeZone, fixtureBusinessDayCutoff);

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

  it("reports reservation volume, room nights, and losses by planned-arrival source", async () => {
    const checkIn = addDays(today, 100);
    const direct = await createBooking([fixture.roomIds[0], fixture.roomIds[1]], checkIn, addDays(today, 102));
    const cancelledOta = await createBooking([fixture.roomIds[2]], checkIn, addDays(today, 103), undefined, "0", undefined, false, "booking_com");
    expect(direct.response.statusCode, direct.response.body).toBe(201);
    expect(cancelledOta.response.statusCode, cancelledOta.response.body).toBe(201);
    expect((await runBookingAction(cancelledOta.body.data.id, "cancel", cancelledOta.body.data.version)).statusCode).toBe(200);

    const response = await app.inject({
      method: "GET",
      url: `/v1/reports/source-performance?propertyId=${fixture.propertyId}&from=${checkIn}&to=${checkIn}`,
      headers: authHeaders(),
    });
    expect(response.statusCode, response.body).toBe(200);
    expect((response.json() as { data: unknown }).data).toEqual({
      from: checkIn,
      to: checkIn,
      totals: { bookingCount: 2, roomNightCount: 7, cancelledCount: 1, noShowCount: 0, lossRate: 50 },
      sources: [
        { source: "direct", bookingCount: 1, roomNightCount: 4, cancelledCount: 0, noShowCount: 0, lossRate: 0 },
        { source: "booking_com", bookingCount: 1, roomNightCount: 3, cancelledCount: 1, noShowCount: 0, lossRate: 100 },
      ],
    });
  });

  it("keeps a same-day room turnover prioritized until the arriving booking is resolved", async () => {
    const departing = await createBooking([fixture.roomIds[4]], addDays(today, -2), today, `P-${randomUUID()}`);
    expect(departing.response.statusCode).toBe(201);
    const checkedIn = await runBookingAction(departing.body.data.id, "check-in", departing.body.data.version);
    expect(checkedIn.statusCode).toBe(200);
    const checkedInVersion = (checkedIn.json() as { data: { version: number } }).data.version;

    const arriving = await createBooking([fixture.roomIds[4]], today, addDays(today, 1));
    expect(arriving.response.statusCode).toBe(201);
    const getTurnovers = () => app.inject({
      method: "GET",
      url: `/v1/rooms/same-day-turnovers?propertyId=${fixture.propertyId}`,
      headers: authHeaders(),
    });

    const beforeCheckout = await getTurnovers();
    expect(beforeCheckout.statusCode, beforeCheckout.body).toBe(200);
    expect((beforeCheckout.json() as { data: { rooms: Array<{ roomId: string; housekeepingStatus: string | null }> } }).data.rooms)
      .toContainEqual(expect.objectContaining({ roomId: fixture.roomIds[4], housekeepingStatus: "clean" }));

    expect((await runBookingAction(departing.body.data.id, "check-out", checkedInVersion)).statusCode).toBe(200);
    const afterCheckout = await getTurnovers();
    expect((afterCheckout.json() as { data: { rooms: Array<{ roomId: string; housekeepingStatus: string | null }> } }).data.rooms)
      .toContainEqual(expect.objectContaining({ roomId: fixture.roomIds[4], housekeepingStatus: "dirty" }));

    const cleaned = await app.inject({
      method: "PATCH",
      url: `/v1/rooms/${fixture.roomIds[4]}/housekeeping-status`,
      headers: authHeaders(),
      payload: { status: "clean", note: "Aynı gün girişe hazır" },
    });
    expect(cleaned.statusCode).toBe(200);
    expect(((await getTurnovers()).json() as { data: { rooms: Array<{ roomId: string; housekeepingStatus: string | null }> } }).data.rooms)
      .toContainEqual(expect.objectContaining({ roomId: fixture.roomIds[4], housekeepingStatus: "clean" }));

    expect((await runBookingAction(arriving.body.data.id, "cancel", arriving.body.data.version)).statusCode).toBe(200);
    expect(((await getTurnovers()).json() as { data: { rooms: Array<{ roomId: string }> } }).data.rooms)
      .not.toContainEqual(expect.objectContaining({ roomId: fixture.roomIds[4] }));
  });

  it("exposes operational notes in reservation search and daily operations", async () => {
    const booking = await createBooking(
      [fixture.roomIds[6]],
      today,
      addDays(today, 1),
      undefined,
      "0",
      "Bebek yatağı hazırlanacak",
      true,
    );
    expect(booking.response.statusCode, booking.response.body).toBe(201);

    const searchResponse = await app.inject({
      method: "GET",
      url: `/v1/bookings/search?propertyId=${fixture.propertyId}&search=${encodeURIComponent("bebek yatağı")}`,
      headers: authHeaders(),
    });
    expect(searchResponse.statusCode, searchResponse.body).toBe(200);
    expect((searchResponse.json() as { data: { items: Array<{ id: string; notes: string | null; isImportantNote: boolean }> } }).data.items)
      .toContainEqual(expect.objectContaining({ id: booking.body.data.id, notes: "Bebek yatağı hazırlanacak", isImportantNote: true }));

    const operationsResponse = await app.inject({
      method: "GET",
      url: `/v1/bookings/operations?propertyId=${fixture.propertyId}`,
      headers: authHeaders(),
    });
    expect(operationsResponse.statusCode, operationsResponse.body).toBe(200);
    expect((operationsResponse.json() as { data: { operations: Array<{ bookingId: string; primaryGuestPhone: string | null; notes: string | null; isImportantNote: boolean }> } }).data.operations)
      .toContainEqual(expect.objectContaining({ bookingId: booking.body.data.id, primaryGuestPhone: "05550000000", notes: "Bebek yatağı hazırlanacak", isImportantNote: true }));

    const updatedResponse = await app.inject({
      method: "PATCH",
      url: `/v1/bookings/${booking.body.data.id}`,
      headers: authHeaders(),
      payload: { version: booking.body.data.version, notes: "Sessiz oda talebi", isImportantNote: false },
    });
    expect(updatedResponse.statusCode, updatedResponse.body).toBe(200);
    const updatedVersion = (updatedResponse.json() as { data: { version: number } }).data.version;
    expect((await runBookingAction(booking.body.data.id, "cancel", updatedVersion)).statusCode).toBe(200);
  });

  it("records a complimentary upgrade only when moving to a higher room type", async () => {
    const booking = await createBooking([fixture.roomIds[0]], addDays(today, -1), addDays(today, 1), `P-${randomUUID()}`, "5000");
    expect(booking.response.statusCode).toBe(201);
    const checkedInResponse = await runBookingAction(booking.body.data.id, "check-in", booking.body.data.version);
    expect(checkedInResponse.statusCode).toBe(200);
    const checkedInVersion = (checkedInResponse.json() as { data: { version: number } }).data.version;

    const upgradeResponse = await app.inject({
      method: "POST",
      url: `/v1/bookings/${booking.body.data.id}/move-room`,
      headers: mutationHeaders(),
      payload: {
        version: checkedInVersion,
        bookingRoomId: booking.body.data.rooms[0]?.id,
        targetRoomId: fixture.roomIds[6],
        reason: "complimentary_upgrade",
      },
    });
    expect(upgradeResponse.statusCode, upgradeResponse.body).toBe(200);
    const upgrade = (upgradeResponse.json() as { data: { bookingRoomId: string; version: number; previousRoomTypeName: string; roomTypeName: string; isComplimentaryUpgrade: boolean } }).data;
    expect(upgrade).toMatchObject({ previousRoomTypeName: "Standart", roomTypeName: "Deluxe", isComplimentaryUpgrade: true });

    const bookingResponse = await app.inject({ method: "GET", url: `/v1/bookings/${booking.body.data.id}`, headers: authHeaders() });
    expect(bookingResponse.statusCode, bookingResponse.body).toBe(200);
    expect((bookingResponse.json() as { data: { rooms: Array<{ roomId: string; nightlyRateMinor: string; occupancyStatus: string }> } }).data.rooms)
      .toContainEqual(expect.objectContaining({ roomId: fixture.roomIds[6], nightlyRateMinor: "5000", occupancyStatus: "checked_in" }));

    const invalidDowngrade = await app.inject({
      method: "POST",
      url: `/v1/bookings/${booking.body.data.id}/move-room`,
      headers: mutationHeaders(),
      payload: {
        version: upgrade.version,
        bookingRoomId: upgrade.bookingRoomId,
        targetRoomId: fixture.roomIds[0],
        reason: "complimentary_upgrade",
      },
    });
    expect(invalidDowngrade.statusCode).toBe(400);
    expect((invalidDowngrade.json() as { error: { message: string } }).error.message).toContain("daha yüksek");

    const historyResponse = await app.inject({ method: "GET", url: `/v1/bookings/${booking.body.data.id}/history`, headers: authHeaders() });
    expect(historyResponse.statusCode, historyResponse.body).toBe(200);
    expect((historyResponse.json() as { data: Array<{ action: string; metadata: Record<string, unknown> }> }).data)
      .toContainEqual(expect.objectContaining({ action: "booking.room_moved", metadata: expect.objectContaining({ previousRoomTypeName: "Standart", roomTypeName: "Deluxe", reason: "complimentary_upgrade" }) }));

    expect((await runBookingAction(booking.body.data.id, "check-out", upgrade.version)).statusCode).toBe(200);
    await Promise.all([fixture.roomIds[0], fixture.roomIds[6]].map((roomId) => app.inject({
      method: "PATCH",
      url: `/v1/rooms/${roomId}/housekeeping-status`,
      headers: authHeaders(),
      payload: { status: "clean" },
    })));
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

  it("returns daily operations and occupancy from the same business-day summary", async () => {
    const salesOut = await app.inject({
      method: "POST",
      url: `/v1/rooms/${fixture.roomIds[0]}/out-of-service`,
      headers: authHeaders(),
      payload: { startsOn: today, endsOn: addDays(today, 1), reason: "Günlük bakım" },
    });
    expect(salesOut.statusCode).toBe(201);

    const response = await app.inject({
      method: "GET",
      url: `/v1/bookings/operations?propertyId=${fixture.propertyId}`,
      headers: authHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const summary = (response.json() as {
      data: {
        businessDate: string;
        operations: unknown[];
        occupancy: {
          totalRooms: number;
          inactiveRooms: number;
          outOfServiceRooms: number;
          sellableRooms: number;
          occupiedRooms: number;
          vacantRooms: number;
          occupancyRate: number;
        };
      };
    }).data;
    expect(summary.businessDate).toBe(today);
    expect(Array.isArray(summary.operations)).toBe(true);
    expect(summary.occupancy).toEqual({
      totalRooms: 7,
      inactiveRooms: 0,
      outOfServiceRooms: 1,
      sellableRooms: 6,
      occupiedRooms: 1,
      vacantRooms: 5,
      occupancyRate: 16.7,
    });

    const forecastResponse = await app.inject({
      method: "GET",
      url: `/v1/reports/occupancy-forecast?propertyId=${fixture.propertyId}&days=7`,
      headers: authHeaders(),
    });
    expect(forecastResponse.statusCode, forecastResponse.body).toBe(200);
    const forecast = (forecastResponse.json() as {
      data: { businessDate: string; days: Array<{ date: string; sellableRooms: number; reservedRooms: number; availableRooms: number; outOfServiceRooms: number; occupancyRate: number }> };
    }).data;
    expect(forecast.businessDate).toBe(today);
    expect(forecast.days).toHaveLength(7);
    expect(forecast.days[0]).toEqual({ date: today, sellableRooms: 6, reservedRooms: 1, availableRooms: 5, outOfServiceRooms: 1, occupancyRate: 16.7 });
    expect(forecast.days[1]).toEqual({ date: addDays(today, 1), sellableRooms: 7, reservedRooms: 2, availableRooms: 5, outOfServiceRooms: 0, occupancyRate: 28.6 });

    const upcomingResponse = await app.inject({
      method: "GET",
      url: `/v1/bookings/upcoming-summary?propertyId=${fixture.propertyId}`,
      headers: authHeaders(),
    });
    expect(upcomingResponse.statusCode, upcomingResponse.body).toBe(200);
    const upcoming = (upcomingResponse.json() as {
      data: {
        businessDate: string;
        days: Array<{ date: string; bookingCount: number; departureRoomCount: number; departureBookingCount: number }>;
        sevenDayDepartureBookingCount: number;
      };
    }).data;
    expect(upcoming.businessDate).toBe(today);
    expect(upcoming.days).toHaveLength(7);
    expect(upcoming.days.map((day) => day.bookingCount)).toEqual([0, 1, 0, 1, 0, 0, 0]);
    expect(upcoming.days.map((day) => day.departureRoomCount)).toEqual([0, 0, 0, 1, 0, 1, 1]);
    expect(upcoming.days.map((day) => day.departureBookingCount)).toEqual([0, 0, 0, 1, 0, 1, 1]);
    expect(upcoming.sevenDayDepartureBookingCount).toBe(3);

    const tomorrowArrivalsResponse = await app.inject({
      method: "GET",
      url: `/v1/bookings/search?propertyId=${fixture.propertyId}&status=confirmed&arrivalFrom=${addDays(today, 1)}&arrivalTo=${addDays(today, 1)}`,
      headers: authHeaders(),
    });
    expect(tomorrowArrivalsResponse.statusCode, tomorrowArrivalsResponse.body).toBe(200);
    const tomorrowArrivals = (tomorrowArrivalsResponse.json() as {
      data: { total: number; items: Array<{ status: string }> };
    }).data;
    expect(tomorrowArrivals.total).toBe(1);
    expect(tomorrowArrivals.items).toEqual([expect.objectContaining({ status: "confirmed" })]);

    const departureResponse = await app.inject({
      method: "GET",
      url: `/v1/bookings/search?propertyId=${fixture.propertyId}&departureFrom=${addDays(today, 3)}&departureTo=${addDays(today, 3)}`,
      headers: authHeaders(),
    });
    expect(departureResponse.statusCode, departureResponse.body).toBe(200);
    const departures = (departureResponse.json() as {
      data: { total: number; items: Array<{ status: string }> };
    }).data;
    expect(departures.total).toBe(1);
    expect(departures.items).toEqual([expect.objectContaining({ status: "checked_in" })]);
  });
});

describe("folio and cashier integration", () => {
  const today = getBusinessDate(new Date(), fixtureTimeZone, fixtureBusinessDayCutoff);

  it("counts only payments and refunds in the cashier and keeps idempotent payments single", async () => {
    const booking = await createBooking([fixture.roomIds[0]], addDays(today, 40), addDays(today, 41), undefined, "10000");
    expect(booking.response.statusCode).toBe(201);
    const folioId = booking.body.data.folioId;

    const charge = await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/charges`,
      headers: mutationHeaders(),
      payload: { amountMinor: "5000", description: "Minibar", category: "minibar" },
    });
    expect(charge.statusCode).toBe(201);
    const chargeId = (charge.json() as { data: { id: string } }).data.id;

    const cashPaymentKey = randomUUID();
    const cashPaymentPayload = { amountMinor: "8000", description: "Nakit tahsilat", method: "cash" };
    const firstCashPayment = await app.inject({ method: "POST", url: `/v1/folios/${folioId}/payments`, headers: { ...authHeaders(), "idempotency-key": cashPaymentKey }, payload: cashPaymentPayload });
    const repeatedCashPayment = await app.inject({ method: "POST", url: `/v1/folios/${folioId}/payments`, headers: { ...authHeaders(), "idempotency-key": cashPaymentKey }, payload: cashPaymentPayload });
    expect(firstCashPayment.statusCode).toBe(201);
    expect(repeatedCashPayment.statusCode).toBe(201);
    expect((repeatedCashPayment.json() as { data: { id: string } }).data.id).toBe((firstCashPayment.json() as { data: { id: string } }).data.id);

    expect((await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/payments`,
      headers: mutationHeaders(),
      payload: { amountMinor: "7000", description: "Kart tahsilatı", method: "credit_card" },
    })).statusCode).toBe(201);
    expect((await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/refunds`,
      headers: mutationHeaders(),
      payload: { amountMinor: "2000", description: "Nakit iade", method: "cash" },
    })).statusCode).toBe(201);

    const reservationSearch = await app.inject({
      method: "GET",
      url: `/v1/bookings/search?propertyId=${fixture.propertyId}&search=${booking.body.data.confirmationCode}`,
      headers: authHeaders(),
    });
    expect(reservationSearch.statusCode, reservationSearch.body).toBe(200);
    expect((reservationSearch.json() as { data: { items: Array<{ id: string; folioBalanceMinor: string | null }> } }).data.items)
      .toContainEqual(expect.objectContaining({ id: booking.body.data.id, folioBalanceMinor: "2000" }));

    const excessiveRefund = await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/refunds`,
      headers: mutationHeaders(),
      payload: { amountMinor: "14000", description: "Fazla iade", method: "cash" },
    });
    expect(excessiveRefund.statusCode).toBe(409);

    const beforeReversal = await app.inject({ method: "GET", url: `/v1/cashier/daily-summary?propertyId=${fixture.propertyId}&date=${today}`, headers: authHeaders() });
    expect(beforeReversal.statusCode).toBe(200);
    const beforeSummary = (beforeReversal.json() as { data: { totalPaymentsMinor: string; totalRefundsMinor: string; netCollectedMinor: string; methods: Array<{ method: string; paymentsMinor: string; refundsMinor: string; netMinor: string }>; movements: Array<{ type: string }> } }).data;
    expect(beforeSummary).toMatchObject({ totalPaymentsMinor: "15000", totalRefundsMinor: "2000", netCollectedMinor: "13000" });
    expect(beforeSummary.movements).toHaveLength(3);
    expect(beforeSummary.methods.find((method) => method.method === "cash")).toMatchObject({ paymentsMinor: "8000", refundsMinor: "2000", netMinor: "6000" });
    expect(beforeSummary.methods.find((method) => method.method === "credit_card")).toMatchObject({ paymentsMinor: "7000", refundsMinor: "0", netMinor: "7000" });

    const reversal = await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/entries/${chargeId}/reverse`,
      headers: mutationHeaders(),
      payload: { reason: "Yanlış eklenmiş" },
    });
    expect(reversal.statusCode).toBe(201);
    const afterReversal = await app.inject({ method: "GET", url: `/v1/cashier/daily-summary?propertyId=${fixture.propertyId}&date=${today}`, headers: authHeaders() });
    expect(afterReversal.statusCode).toBe(200);
    expect((afterReversal.json() as { data: unknown }).data).toMatchObject({ totalPaymentsMinor: "15000", totalRefundsMinor: "2000", netCollectedMinor: "13000" });

    const folio = await app.inject({ method: "GET", url: `/v1/folios/${folioId}`, headers: authHeaders() });
    expect(folio.statusCode).toBe(200);
    expect((folio.json() as { data: { balanceMinor: string; refundableMinor: string } }).data).toMatchObject({ balanceMinor: "-3000", refundableMinor: "13000" });

    const openBalances = await app.inject({ method: "GET", url: `/v1/reports/open-balances?propertyId=${fixture.propertyId}`, headers: authHeaders() });
    expect(openBalances.statusCode, openBalances.body).toBe(200);
    const creditItem = (openBalances.json() as { data: { items: Array<{ bookingId: string; balanceMinor: string }> } }).data.items
      .find((item) => item.bookingId === booking.body.data.id);
    expect(creditItem).toMatchObject({ bookingId: booking.body.data.id, balanceMinor: "-3000" });
  });

  it("keeps a departed folio open with a balance and closes it when the balance reaches zero", async () => {
    const booking = await createBooking([fixture.roomIds[1]], addDays(today, -12), addDays(today, -11), `P-${randomUUID()}`, "10000");
    expect(booking.response.statusCode).toBe(201);
    const checkedIn = await runBookingAction(booking.body.data.id, "check-in", booking.body.data.version);
    expect(checkedIn.statusCode).toBe(200);
    const checkedInVersion = (checkedIn.json() as { data: { version: number } }).data.version;
    expect((await runBookingAction(booking.body.data.id, "check-out", checkedInVersion)).statusCode).toBe(200);

    const openFolio = await app.inject({ method: "GET", url: `/v1/folios/${booking.body.data.folioId}`, headers: authHeaders() });
    expect(openFolio.statusCode).toBe(200);
    expect((openFolio.json() as { data: { balanceMinor: string; isClosed: boolean } }).data).toMatchObject({ balanceMinor: "10000", isClosed: false });

    const openBalancesBeforePayment = await app.inject({ method: "GET", url: `/v1/reports/open-balances?propertyId=${fixture.propertyId}`, headers: authHeaders() });
    expect(openBalancesBeforePayment.statusCode, openBalancesBeforePayment.body).toBe(200);
    const receivableItem = (openBalancesBeforePayment.json() as { data: { items: Array<{ bookingId: string; bookingStatus: string; balanceMinor: string }> } }).data.items
      .find((item) => item.bookingId === booking.body.data.id);
    expect(receivableItem).toMatchObject({ bookingId: booking.body.data.id, bookingStatus: "checked_out", balanceMinor: "10000" });

    const payment = await app.inject({
      method: "POST",
      url: `/v1/folios/${booking.body.data.folioId}/payments`,
      headers: mutationHeaders(),
      payload: { amountMinor: "10000", description: "Çıkış tahsilatı", method: "bank_transfer" },
    });
    expect(payment.statusCode).toBe(201);
    const closedFolio = await app.inject({ method: "GET", url: `/v1/folios/${booking.body.data.folioId}`, headers: authHeaders() });
    expect((closedFolio.json() as { data: { balanceMinor: string; isClosed: boolean } }).data).toMatchObject({ balanceMinor: "0", isClosed: true });

    const openBalancesAfterPayment = await app.inject({ method: "GET", url: `/v1/reports/open-balances?propertyId=${fixture.propertyId}`, headers: authHeaders() });
    expect(openBalancesAfterPayment.statusCode, openBalancesAfterPayment.body).toBe(200);
    expect((openBalancesAfterPayment.json() as { data: { items: Array<{ bookingId: string }> } }).data.items)
      .not.toContainEqual(expect.objectContaining({ bookingId: booking.body.data.id }));

    const closedCharge = await app.inject({
      method: "POST",
      url: `/v1/folios/${booking.body.data.folioId}/charges`,
      headers: mutationHeaders(),
      payload: { amountMinor: "100", description: "Geç ücret", category: "other" },
    });
    expect(closedCharge.statusCode).toBe(409);
  });

  it("closes a cancelled folio when reversing its final extra charge", async () => {
    const booking = await createBooking([fixture.roomIds[2]], addDays(today, 10), addDays(today, 11), undefined, "10000");
    expect(booking.response.statusCode).toBe(201);
    const folioId = booking.body.data.folioId;

    const charge = await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/charges`,
      headers: mutationHeaders(),
      payload: { amountMinor: "500", description: "Minibar", category: "minibar" },
    });
    expect(charge.statusCode).toBe(201);
    const chargeId = (charge.json() as { data: { id: string } }).data.id;

    const cancelled = await app.inject({
      method: "POST",
      url: `/v1/bookings/${booking.body.data.id}/cancel`,
      headers: mutationHeaders(),
      payload: { version: booking.body.data.version, cancellationReason: "guest_request", folioDisposition: "reverse_room_charges" },
    });
    expect(cancelled.statusCode).toBe(200);

    const reversal = await app.inject({
      method: "POST",
      url: `/v1/folios/${folioId}/entries/${chargeId}/reverse`,
      headers: mutationHeaders(),
      payload: { reason: "Yanlış eklenmiş" },
    });
    expect(reversal.statusCode).toBe(201);

    const folio = await app.inject({ method: "GET", url: `/v1/folios/${folioId}`, headers: authHeaders() });
    expect(folio.statusCode).toBe(200);
    expect((folio.json() as { data: { balanceMinor: string; isClosed: boolean } }).data).toMatchObject({ balanceMinor: "0", isClosed: true });
  });
});

describe("authorization and session integration", () => {
  it("requires authentication on every protected API surface", async () => {
    const today = getBusinessDate(new Date(), fixtureTimeZone, fixtureBusinessDayCutoff);
    const protectedRoutes = [
      `/v1/properties/${fixture.propertyId}/activity`,
      `/v1/rooms?propertyId=${fixture.propertyId}`,
      `/v1/rooms/availability?propertyId=${fixture.propertyId}&from=${today}&to=${addDays(today, 1)}`,
      `/v1/bookings?propertyId=${fixture.propertyId}`,
      `/v1/bookings/operations?propertyId=${fixture.propertyId}`,
      `/v1/guests?propertyId=${fixture.propertyId}`,
      `/v1/cashier/daily-summary?propertyId=${fixture.propertyId}&date=${today}`,
      `/v1/folios/${randomUUID()}`,
      `/v1/reports/occupancy-forecast?propertyId=${fixture.propertyId}`,
      `/v1/reports/open-balances?propertyId=${fixture.propertyId}`,
      `/v1/reports/source-performance?propertyId=${fixture.propertyId}&from=${today}&to=${addDays(today, 1)}`,
    ];

    for (const url of protectedRoutes) {
      expect((await app.inject({ method: "GET", url })).statusCode, url).toBe(401);
    }
  });

  it("does not disclose unknown resource identifiers", async () => {
    const unknownId = randomUUID();
    const requests = [
      { method: "GET" as const, url: `/v1/bookings/${unknownId}` },
      { method: "GET" as const, url: `/v1/bookings/${unknownId}/history` },
      { method: "GET" as const, url: `/v1/folios/${unknownId}` },
      { method: "GET" as const, url: `/v1/folios/${unknownId}/statement` },
      { method: "GET" as const, url: `/v1/guests/${unknownId}?propertyId=${fixture.propertyId}` },
      { method: "GET" as const, url: `/v1/rooms/${unknownId}/housekeeping-history` },
      { method: "GET" as const, url: `/v1/reports/tga-monthly-snapshots/${unknownId}` },
      { method: "GET" as const, url: `/v1/reports/tga-monthly-snapshots/${unknownId}/submissions` },
    ];

    for (const request of requests) {
      const response = await app.inject({ ...request, headers: authHeaders() });
      expect(response.statusCode, request.url).toBe(404);
    }
  });

  it("applies role and property boundaries immediately, then revokes and restores property access", async () => {
    const username = `${testDatabaseName}.reception`;
    const password = "Reception123!";
    const created = await createStaffMember(username, password, "reception");
    expect(created.response.statusCode).toBe(201);
    expect((await createStaffMember(username, password, "reception")).response.statusCode).toBe(409);

    const receptionLogin = await login(username, password);
    expect(receptionLogin.response.statusCode).toBe(200);
    expect(receptionLogin.mustChangePassword).toBe(true);
    const temporaryReceptionHeaders = { authorization: `Bearer ${receptionLogin.accessToken}` };
    const restricted = await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: temporaryReceptionHeaders });
    expect(restricted.statusCode).toBe(403);
    expect(restricted.json().error.code).toBe("PASSWORD_CHANGE_REQUIRED");
    const finalizedPassword = "Reception456!";
    expect((await app.inject({ method: "PATCH", url: "/v1/auth/password", headers: temporaryReceptionHeaders, payload: { currentPassword: password, newPassword: finalizedPassword, newPasswordConfirmation: finalizedPassword } })).statusCode).toBe(204);
    const finalizedReceptionLogin = await login(username, finalizedPassword);
    expect(finalizedReceptionLogin.mustChangePassword).toBe(false);
    const receptionHeaders = { authorization: `Bearer ${finalizedReceptionLogin.accessToken}` };
    expect((await app.inject({ method: "GET", url: `/v1/properties/${fixture.propertyId}/members`, headers: receptionHeaders })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: `/v1/properties/${fixture.propertyId}/activity`, headers: receptionHeaders })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: receptionHeaders })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.secondaryPropertyId}`, headers: receptionHeaders })).statusCode).toBe(403);

    const roleChanged = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${created.body.data.userId}`,
      headers: authHeaders(),
      payload: { role: "housekeeping" },
    });
    expect(roleChanged.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/v1/cashier/daily-summary?propertyId=${fixture.propertyId}&date=${getBusinessDate(new Date(), fixtureTimeZone, fixtureBusinessDayCutoff)}`, headers: receptionHeaders })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: `/v1/reports/occupancy-forecast?propertyId=${fixture.propertyId}`, headers: receptionHeaders })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: `/v1/reports/open-balances?propertyId=${fixture.propertyId}`, headers: receptionHeaders })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: `/v1/reports/source-performance?propertyId=${fixture.propertyId}&from=2026-09-01&to=2026-09-30`, headers: receptionHeaders })).statusCode).toBe(403);

    const deactivated = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${created.body.data.userId}`,
      headers: authHeaders(),
      payload: { isActive: false },
    });
    expect(deactivated.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: receptionHeaders })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/v1/auth/refresh", headers: { cookie: receptionLogin.cookieHeader } })).statusCode).toBe(401);
    expect((await login(username, finalizedPassword)).response.statusCode).toBe(401);

    const reactivated = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${created.body.data.userId}`,
      headers: authHeaders(),
      payload: { isActive: true },
    });
    expect(reactivated.statusCode).toBe(200);
    expect((await login(username, finalizedPassword)).response.statusCode).toBe(200);
  });

  it("revokes every existing session when a user changes their own password", async () => {
    const username = `${testDatabaseName}.manager`;
    const oldPassword = "Manager123!";
    const newPassword = "Manager456!";
    expect((await createStaffMember(username, oldPassword, "manager")).response.statusCode).toBe(201);
    const managerLogin = await login(username, oldPassword);
    expect(managerLogin.response.statusCode).toBe(200);
    const managerHeaders = { authorization: `Bearer ${managerLogin.accessToken}` };

    const wrongCurrentPassword = await app.inject({
      method: "PATCH",
      url: "/v1/auth/password",
      headers: managerHeaders,
      payload: { currentPassword: "YanlisParola123!", newPassword, newPasswordConfirmation: newPassword },
    });
    expect(wrongCurrentPassword.statusCode).toBe(400);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: managerHeaders })).statusCode).toBe(403);

    const changed = await app.inject({
      method: "PATCH",
      url: "/v1/auth/password",
      headers: managerHeaders,
      payload: { currentPassword: oldPassword, newPassword, newPasswordConfirmation: newPassword },
    });
    expect(changed.statusCode).toBe(204);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: managerHeaders })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/v1/auth/refresh", headers: { cookie: managerLogin.cookieHeader } })).statusCode).toBe(401);
    const oldPasswordLogin = await login(username, oldPassword);
    expect(oldPasswordLogin.response.statusCode).toBe(401);
    const updatedManagerLogin = await login(username, newPassword);
    expect(updatedManagerLogin.response.statusCode).toBe(200);
    expect(updatedManagerLogin.mustChangePassword).toBe(false);
  });

  it("allows only the owner to reset staff passwords and invalidates the staff sessions", async () => {
    const username = `${testDatabaseName}.reset`;
    const oldPassword = "ResetUser123!";
    const newPassword = "ResetUser456!";
    const created = await createStaffMember(username, oldPassword, "reception");
    expect(created.response.statusCode).toBe(201);
    const staffLogin = await login(username, oldPassword);
    expect(staffLogin.response.statusCode).toBe(200);
    const staffHeaders = { authorization: `Bearer ${staffLogin.accessToken}` };

    const forbiddenReset = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${created.body.data.userId}/password`,
      headers: staffHeaders,
      payload: { newPassword, newPasswordConfirmation: newPassword },
    });
    expect(forbiddenReset.statusCode).toBe(403);

    const reset = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${created.body.data.userId}/password`,
      headers: authHeaders(),
      payload: { newPassword, newPasswordConfirmation: newPassword },
    });
    expect(reset.statusCode).toBe(204);
    expect((await app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: staffHeaders })).statusCode).toBe(401);
    const resetOldPasswordLogin = await login(username, oldPassword);
    expect(resetOldPasswordLogin.error?.code).toBe("AUTHENTICATION_REQUIRED");
    expect(resetOldPasswordLogin.response.statusCode).toBe(401);
    const resetStaffLogin = await login(username, newPassword, "127.0.0.2");
    expect(resetStaffLogin.response.statusCode).toBe(200);
    expect(resetStaffLogin.mustChangePassword).toBe(true);

    const ownerReset = await app.inject({
      method: "PATCH",
      url: `/v1/properties/${fixture.propertyId}/members/${fixture.ownerId}/password`,
      headers: authHeaders(),
      payload: { newPassword: "OwnerReset123!", newPasswordConfirmation: "OwnerReset123!" },
    });
    expect(ownerReset.statusCode).toBe(409);
  });
});

describe("60-room acceptance integration", () => {
  it("keeps room inventory, calendar bookings, and operations consistent at 60 rooms", async () => {
    const databaseUrl = process.env.DATABASE_ADMIN_URL;
    if (!databaseUrl) throw new Error("DATABASE_ADMIN_URL is required for the acceptance fixture.");
    const fixtureDatabase = createDatabase(databaseUrl);
    const addedRoomIds: string[] = Array.from({ length: 53 }, () => randomUUID());
    try {
      await fixtureDatabase.db.insert(rooms).values(addedRoomIds.map((id, index) => ({
        id,
        tenantId: fixture.tenantId,
        propertyId: fixture.propertyId,
        roomTypeId: fixture.roomTypeId,
        name: String(201 + index),
        floor: String(Math.floor(index / 10) + 2),
      })));
      await fixtureDatabase.db.insert(roomHousekeeping).values(addedRoomIds.map((roomId) => ({
        tenantId: fixture.tenantId,
        propertyId: fixture.propertyId,
        roomId,
        status: "clean" as const,
        changedBy: fixture.ownerId,
      })));
    } finally {
      await fixtureDatabase.client.end();
    }

    const businessDate = getBusinessDate(new Date(), fixtureTimeZone, fixtureBusinessDayCutoff);
    const createdBookingIds = new Set<string>();
    // Isolate the dense fixture from request limits accumulated by earlier integration scenarios.
    const acceptanceClientIp = "127.0.0.10";
    for (const roomId of addedRoomIds) {
      const created = await createBooking([roomId], addDays(businessDate, 1), addDays(businessDate, 3), undefined, "0", undefined, false, "direct", acceptanceClientIp);
      expect(created.response.statusCode, created.response.body).toBe(201);
      createdBookingIds.add(created.body.data.id);
    }

    const [roomResponse, bookingResponse, operationsResponse] = await Promise.all([
      app.inject({ method: "GET", url: `/v1/rooms?propertyId=${fixture.propertyId}`, headers: { ...authHeaders(), "x-forwarded-for": acceptanceClientIp } }),
      app.inject({ method: "GET", url: `/v1/bookings?propertyId=${fixture.propertyId}&from=${businessDate}&to=${addDays(businessDate, 21)}`, headers: { ...authHeaders(), "x-forwarded-for": acceptanceClientIp } }),
      app.inject({ method: "GET", url: `/v1/bookings/operations?propertyId=${fixture.propertyId}`, headers: { ...authHeaders(), "x-forwarded-for": acceptanceClientIp } }),
    ]);
    expect(roomResponse.statusCode, roomResponse.body).toBe(200);
    expect(bookingResponse.statusCode, bookingResponse.body).toBe(200);
    expect(operationsResponse.statusCode, operationsResponse.body).toBe(200);
    const returnedRooms = (roomResponse.json() as { data: Array<{ id: string }> }).data;
    const returnedBookings = (bookingResponse.json() as { data: Array<{ id: string; rooms: Array<{ roomId: string }> }> }).data;
    const operations = (operationsResponse.json() as { data: { occupancy: { totalRooms: number } } }).data;
    expect(returnedRooms).toHaveLength(60);
    expect(operations.occupancy.totalRooms).toBe(60);
    expect(returnedBookings.filter((booking) => createdBookingIds.has(booking.id))).toHaveLength(53);
    expect(returnedBookings.flatMap((booking) => booking.rooms).filter((room) => addedRoomIds.includes(room.roomId))).toHaveLength(53);
  }, 60_000);
});
