import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import {
  customerDetailQuerySchema,
  customerListQuerySchema,
  getBusinessDate,
  updateCustomerSchema,
} from "@otelpanel/contracts";
import type { CustomerStayStatus } from "@otelpanel/contracts";
import {
  auditLogs,
  bookingGuests,
  bookingRooms,
  bookings,
  guests,
  properties,
  rooms,
  withTenant,
} from "@otelpanel/db";

import { AppError, sendData } from "../lib/api-error.js";
import { getCustomerStatus, getRelevantBooking } from "../domain/customer-status.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";
import { encryptSensitiveValue, hashSensitiveValue } from "../lib/security.js";
import type { CustomerBookingSummary, CustomerDetailResponse, CustomerListItem, CustomerListResponse } from "./customers.types.js";

const groupBookings = (rows: Array<{
  id: string;
  confirmationCode: string;
  status: CustomerBookingSummary["status"];
  checkIn: string;
  checkOut: string;
  roomName: string;
}>) => {
  const grouped = new Map<string, CustomerBookingSummary>();
  for (const row of rows) {
    const current = grouped.get(row.id);
    if (current) {
      if (row.checkIn < current.checkIn) current.checkIn = row.checkIn;
      if (row.checkOut > current.checkOut) current.checkOut = row.checkOut;
      if (!current.roomNames.includes(row.roomName)) current.roomNames.push(row.roomName);
      continue;
    }
    grouped.set(row.id, {
      id: row.id,
      confirmationCode: row.confirmationCode,
      status: row.status,
      checkIn: row.checkIn,
      checkOut: row.checkOut,
      roomNames: [row.roomName],
    });
  }
  return [...grouped.values()].sort((left, right) => right.checkIn.localeCompare(left.checkIn));
};

const customerRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", app.authenticate);

  app.get("/customers", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx): Promise<CustomerListResponse> => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      const searchPattern = `%${query.search}%`;
      const searchCondition = query.search
        ? or(
          ilike(guests.firstName, searchPattern),
          ilike(guests.lastName, searchPattern),
          ilike(guests.email, searchPattern),
          ilike(guests.phone, searchPattern),
        )
        : undefined;
      const customerRows = await tx.selectDistinct({
        id: guests.id,
        firstName: guests.firstName,
        lastName: guests.lastName,
        email: guests.email,
        phone: guests.phone,
        identityType: guests.identityType,
        identityCiphertext: guests.identityCiphertext,
      }).from(guests)
        .innerJoin(bookingGuests, eq(bookingGuests.guestId, guests.id))
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .where(and(eq(bookings.propertyId, query.propertyId), searchCondition))
        .orderBy(guests.lastName, guests.firstName);

      const customerIds = customerRows.map((customer) => customer.id);
      const bookingRows = customerIds.length === 0 ? [] : await tx.select({
        customerId: bookingGuests.guestId,
        id: bookings.id,
        confirmationCode: bookings.confirmationCode,
        status: bookings.status,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        roomName: rooms.name,
      }).from(bookingGuests)
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .innerJoin(bookingRooms, eq(bookingRooms.bookingId, bookings.id))
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .where(and(eq(bookings.propertyId, query.propertyId), inArray(bookingGuests.guestId, customerIds)));

      const items: CustomerListItem[] = customerRows.map((customer) => {
        const customerBookings = groupBookings(bookingRows.filter((booking) => booking.customerId === customer.id));
        const status = getCustomerStatus(customerBookings, businessDate);
        return {
          id: customer.id,
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: customer.email,
          phone: customer.phone,
          identityType: customer.identityType,
          hasIdentityNumber: Boolean(customer.identityCiphertext),
          status,
          bookingCount: customerBookings.length,
          completedStayCount: customerBookings.filter((booking) => booking.status === "checked_out").length,
          relevantBooking: getRelevantBooking(customerBookings, status),
        };
      });
      const counts = items.reduce<Record<CustomerStayStatus, number>>((current, customer) => {
        current.all += 1;
        current[customer.status] += 1;
        return current;
      }, { all: 0, occupied: 0, upcoming: 0, past: 0 });
      const filtered = query.status === "all" ? items : items.filter((customer) => customer.status === query.status);
      return { items: filtered.slice(query.offset, query.offset + query.limit), total: filtered.length, counts };
    });
    return sendData(request, result);
  });

  app.get("/customers/:customerId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const customerId = (request.params as { customerId: string }).customerId;

    const result = await withTenant(app.db, request.auth, async (tx): Promise<CustomerDetailResponse> => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const [customer] = await tx.selectDistinct({
        id: guests.id,
        firstName: guests.firstName,
        lastName: guests.lastName,
        email: guests.email,
        phone: guests.phone,
        identityType: guests.identityType,
        identityCiphertext: guests.identityCiphertext,
      }).from(guests)
        .innerJoin(bookingGuests, eq(bookingGuests.guestId, guests.id))
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .where(and(eq(guests.id, customerId), eq(bookings.propertyId, query.propertyId))).limit(1);
      if (!customer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");

      const bookingRows = await tx.select({
        id: bookings.id,
        confirmationCode: bookings.confirmationCode,
        status: bookings.status,
        checkIn: bookingRooms.checkIn,
        checkOut: bookingRooms.checkOut,
        roomName: rooms.name,
      }).from(bookingGuests)
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .innerJoin(bookingRooms, eq(bookingRooms.bookingId, bookings.id))
        .innerJoin(rooms, eq(rooms.id, bookingRooms.roomId))
        .where(and(eq(bookingGuests.guestId, customerId), eq(bookings.propertyId, query.propertyId)))
        .orderBy(desc(bookingRooms.checkIn));
      const customerBookings = groupBookings(bookingRows);
      const status = getCustomerStatus(customerBookings, getBusinessDate(new Date(), property.timezone, property.businessDayCutoff));
      return {
        id: customer.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        phone: customer.phone,
        identityType: customer.identityType,
        hasIdentityNumber: Boolean(customer.identityCiphertext),
        status,
        bookingCount: customerBookings.length,
        completedStayCount: customerBookings.filter((booking) => booking.status === "checked_out").length,
        bookings: customerBookings,
      };
    });
    return sendData(request, result);
  });

  app.patch("/customers/:customerId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const input = updateCustomerSchema.parse(request.body);
    const customerId = (request.params as { customerId: string }).customerId;

    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [accessibleCustomer] = await tx.selectDistinct({ id: guests.id }).from(guests)
        .innerJoin(bookingGuests, eq(bookingGuests.guestId, guests.id))
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .where(and(eq(guests.id, customerId), eq(bookings.propertyId, query.propertyId))).limit(1);
      if (!accessibleCustomer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");

      const [row] = await tx.update(guests).set({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        identityType: input.identityNumber ? input.identityType ?? "national_id" : undefined,
        identityCiphertext: input.identityNumber ? encryptSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : undefined,
        identityHash: input.identityNumber ? hashSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : undefined,
        updatedAt: new Date(),
      }).where(eq(guests.id, customerId)).returning({ id: guests.id });
      if (!row) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: query.propertyId,
        actorUserId: request.auth.userId,
        action: "guest.updated",
        entityType: "guest",
        entityId: customerId,
        // PII values are intentionally excluded from audit metadata.
        metadata: { profileFieldsChanged: true, identityReplaced: Boolean(input.identityNumber) },
      });
      return row;
    });
    return sendData(request, updated);
  });
};

export default customerRoutes;
