import { randomUUID } from "node:crypto";

import { and, desc, eq, ilike, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { FastifyPluginAsync } from "fastify";

import {
  createCustomerSchema,
  customerActionSchema,
  customerDetailQuerySchema,
  customerListQuerySchema,
  customerSuggestionQuerySchema,
  getBusinessDate,
  updateCustomerSchema,
  uuidSchema,
  type CustomerStayStatus,
} from "@otelpanel/contracts";
import {
  auditLogs,
  bookingGuests,
  bookingRooms,
  bookings,
  customerProperties,
  customers,
  idempotencyKeys,
  properties,
  rooms,
  withTenant,
} from "@otelpanel/db";

import { getCustomerEmailLockKey, getCustomerIdentityLockKey, normalizeCustomerEmail, normalizeCustomerName, normalizeCustomerPhone, normalizeCustomerSearch } from "../domain/customer-profile.js";
import { getCustomerStatus, getRelevantBooking } from "../domain/customer-status.js";
import { AppError, sendData } from "../lib/api-error.js";
import { createRequestHash, requireIdempotencyKey } from "../lib/idempotency.js";
import { requireProperty, requireRoles } from "../lib/permissions.js";
import { decryptSensitiveValue, encryptSensitiveValue, hashSensitiveValue } from "../lib/security.js";
import type { CustomerBookingSummary, CustomerDetailResponse, CustomerListItem, CustomerListResponse, CustomerSuggestion } from "./customers.types.js";

const activeBookingStatuses = ["confirmed", "checked_in"] as const;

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

  app.get("/customers/suggestions", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerSuggestionQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx): Promise<CustomerSuggestion[]> => {
      const search = normalizeCustomerSearch(query.q);
      const phone = normalizeCustomerPhone(query.q);
      const email = normalizeCustomerEmail(query.q);
      const matchedCustomers = await tx.select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        identityType: customers.identityType,
        identityCiphertext: customers.identityCiphertext,
      }).from(customerProperties)
        .innerJoin(customers, eq(customers.id, customerProperties.customerId))
        .where(and(
          eq(customerProperties.propertyId, query.propertyId),
          isNull(customers.archivedAt),
          or(
            ilike(customers.searchName, `%${search}%`),
            email ? ilike(customers.normalizedEmail, `%${email}%`) : undefined,
            phone ? ilike(customers.normalizedPhone, `%${phone}%`) : undefined,
          ),
        ))
        .orderBy(customers.lastName, customers.firstName)
        .limit(query.limit);
      const customerIds = matchedCustomers.map((customer) => customer.id);
      const stayRows = customerIds.length === 0 ? [] : await tx.select({
        customerId: bookingGuests.customerId,
        bookingId: bookings.id,
        status: bookings.status,
        checkOut: bookingRooms.checkOut,
      }).from(bookingGuests)
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .innerJoin(bookingRooms, eq(bookingRooms.bookingId, bookings.id))
        .where(and(eq(bookings.propertyId, query.propertyId), inArray(bookingGuests.customerId, customerIds)));

      return matchedCustomers.map((customer) => {
        const stays = stayRows.filter((stay) => stay.customerId === customer.id);
        const completed = stays.filter((stay) => stay.status === "checked_out");
        return {
          id: customer.id,
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: customer.email,
          phone: customer.phone,
          identityType: customer.identityType,
          hasIdentityNumber: Boolean(customer.identityCiphertext),
          completedStayCount: new Set(completed.map((stay) => stay.bookingId)).size,
          lastStayOn: completed.sort((left, right) => right.checkOut.localeCompare(left.checkOut))[0]?.checkOut ?? null,
        };
      });
    });
    return sendData(request, result);
  });

  app.get("/customers", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerListQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);

    const result = await withTenant(app.db, request.auth, async (tx): Promise<CustomerListResponse> => {
      const [property] = await tx.select({ timezone: properties.timezone, businessDayCutoff: properties.businessDayCutoff })
        .from(properties).where(eq(properties.id, query.propertyId)).limit(1);
      if (!property) throw new AppError(404, "NOT_FOUND", "Tesis bulunamadı.");
      const businessDate = getBusinessDate(new Date(), property.timezone, property.businessDayCutoff);
      const search = normalizeCustomerSearch(query.search);
      const phone = normalizeCustomerPhone(query.search);
      const email = normalizeCustomerEmail(query.search);
      const searchCondition = query.search ? or(
        ilike(customers.searchName, `%${search}%`),
        email ? ilike(customers.normalizedEmail, `%${email}%`) : undefined,
        phone ? ilike(customers.normalizedPhone, `%${phone}%`) : undefined,
      ) : undefined;
      const customerRows = await tx.select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        identityType: customers.identityType,
        identityCiphertext: customers.identityCiphertext,
        archivedAt: customers.archivedAt,
        version: customers.version,
      }).from(customerProperties)
        .innerJoin(customers, eq(customers.id, customerProperties.customerId))
        .where(and(eq(customerProperties.propertyId, query.propertyId), searchCondition))
        .orderBy(customers.lastName, customers.firstName);

      const customerIds = customerRows.map((customer) => customer.id);
      const bookingRows = customerIds.length === 0 ? [] : await tx.select({
        customerId: bookingGuests.customerId,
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
        .where(and(eq(bookings.propertyId, query.propertyId), inArray(bookingGuests.customerId, customerIds)));

      const rawBookingsByCustomer = new Map<string, typeof bookingRows>();
      for (const booking of bookingRows) {
        const current = rawBookingsByCustomer.get(booking.customerId) ?? [];
        current.push(booking);
        rawBookingsByCustomer.set(booking.customerId, current);
      }
      const bookingsByCustomer = new Map<string, CustomerBookingSummary[]>();
      for (const [customerId, customerBookingRows] of rawBookingsByCustomer) {
        bookingsByCustomer.set(customerId, groupBookings(customerBookingRows));
      }
      const items: CustomerListItem[] = customerRows.map((customer) => {
        const customerBookings = bookingsByCustomer.get(customer.id) ?? [];
        const operationalStatus = getCustomerStatus(customerBookings, businessDate);
        const status = customer.archivedAt ? "archived" : operationalStatus;
        return {
          id: customer.id,
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: customer.email,
          phone: customer.phone,
          identityType: customer.identityType,
          hasIdentityNumber: Boolean(customer.identityCiphertext),
          isArchived: Boolean(customer.archivedAt),
          version: customer.version,
          status,
          bookingCount: customerBookings.length,
          completedStayCount: customerBookings.filter((booking) => booking.status === "checked_out").length,
          relevantBooking: getRelevantBooking(customerBookings, operationalStatus),
        };
      });
      const counts = items.reduce<Record<CustomerStayStatus, number>>((current, customer) => {
        if (!customer.isArchived) current.all += 1;
        current[customer.status] += 1;
        return current;
      }, { all: 0, occupied: 0, upcoming: 0, past: 0, new: 0, archived: 0 });
      const filtered = query.status === "all" ? items.filter((customer) => !customer.isArchived) : items.filter((customer) => customer.status === query.status);
      return { items: filtered.slice(query.offset, query.offset + query.limit), total: filtered.length, counts };
    });
    return sendData(request, result);
  });

  app.post("/customers", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const input = createCustomerSchema.parse(request.body);
    requireProperty(request, input.propertyId);
    const idempotencyKey = requireIdempotencyKey(request);
    const requestBodyHash = createRequestHash(input);
    const idempotencyId = randomUUID();

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [existing] = await tx.select().from(idempotencyKeys).where(and(
        eq(idempotencyKeys.tenantId, request.auth.tenantId),
        eq(idempotencyKeys.key, idempotencyKey),
      )).limit(1);
      if (existing) {
        if (existing.requestHash !== requestBodyHash) throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Bu Idempotency-Key farklı bir istek için kullanılmış.");
        if (existing.responseBody) return existing.responseBody;
        throw new AppError(409, "CONFLICT", "Aynı işlem halen devam ediyor.");
      }
      await tx.insert(idempotencyKeys).values({
        id: idempotencyId,
        tenantId: request.auth.tenantId,
        key: idempotencyKey,
        requestHash: requestBodyHash,
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      const normalizedEmail = normalizeCustomerEmail(input.email);
      if (normalizedEmail) {
        // Email uniqueness is tenant-wide because a customer profile can be shared by multiple properties.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerEmailLockKey(request.auth.tenantId, normalizedEmail)}, 0))`);
        const [duplicateEmail] = await tx.select({ id: customers.id }).from(customers).where(and(
          eq(customers.tenantId, request.auth.tenantId),
          eq(customers.normalizedEmail, normalizedEmail),
        )).limit(1);
        if (duplicateEmail) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu e-posta adresiyle kayıtlı bir müşteri zaten var. Mevcut müşteriyi seçin veya farklı bir e-posta kullanın.");
      }
      const identityHash = input.identityNumber ? hashSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : null;
      if (identityHash) {
        const identityType = input.identityType ?? "national_id";
        // The transaction-level lock prevents concurrent requests from creating the same identity twice.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerIdentityLockKey(request.auth.tenantId, identityType, identityHash)}, 0))`);
        const [duplicate] = await tx.select({ id: customers.id }).from(customers).where(and(
          eq(customers.tenantId, request.auth.tenantId),
          eq(customers.identityType, identityType),
          eq(customers.identityHash, identityHash),
        )).limit(1);
        if (duplicate) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu kimlik bilgisiyle kayıtlı bir müşteri zaten bulunuyor.");
      }
      const [customer] = await tx.insert(customers).values({
        tenantId: request.auth.tenantId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        normalizedEmail,
        normalizedPhone: normalizeCustomerPhone(input.phone),
        searchName: normalizeCustomerName(input.firstName, input.lastName),
        nationalityCode: input.nationalityCode,
        identityType: input.identityNumber ? input.identityType ?? "national_id" : input.identityType,
        identityCiphertext: input.identityNumber ? encryptSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : null,
        identityHash,
      }).returning({ id: customers.id, version: customers.version });
      if (!customer) throw new AppError(500, "INTERNAL_ERROR", "Müşteri oluşturulamadı.");
      await tx.insert(customerProperties).values({ tenantId: request.auth.tenantId, propertyId: input.propertyId, customerId: customer.id });
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: input.propertyId,
        actorUserId: request.auth.userId,
        action: "customer.created",
        entityType: "customer",
        entityId: customer.id,
        metadata: { source: "manual" },
      });
      await tx.update(idempotencyKeys).set({ responseStatus: 201, responseBody: customer }).where(eq(idempotencyKeys.id, idempotencyId));
      return customer;
    });
    return reply.status(201).send(sendData(request, result));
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
      const [customer] = await tx.select({
        id: customers.id,
        firstName: customers.firstName,
        lastName: customers.lastName,
        email: customers.email,
        phone: customers.phone,
        identityType: customers.identityType,
        identityCiphertext: customers.identityCiphertext,
        archivedAt: customers.archivedAt,
        version: customers.version,
      }).from(customerProperties)
        .innerJoin(customers, eq(customers.id, customerProperties.customerId))
        .where(and(eq(customers.id, customerId), eq(customerProperties.propertyId, query.propertyId))).limit(1);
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
        .where(and(eq(bookingGuests.customerId, customerId), eq(bookings.propertyId, query.propertyId)))
        .orderBy(desc(bookingRooms.checkIn));
      const customerBookings = groupBookings(bookingRows);
      const operationalStatus = getCustomerStatus(customerBookings, getBusinessDate(new Date(), property.timezone, property.businessDayCutoff));
      return {
        id: customer.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        phone: customer.phone,
        identityType: customer.identityType,
        hasIdentityNumber: Boolean(customer.identityCiphertext),
        isArchived: Boolean(customer.archivedAt),
        version: customer.version,
        status: customer.archivedAt ? "archived" : operationalStatus,
        bookingCount: customerBookings.length,
        completedStayCount: customerBookings.filter((booking) => booking.status === "checked_out").length,
        bookings: customerBookings,
      };
    });
    return sendData(request, result);
  });

  app.post("/customers/:customerId/identity/reveal", async (request, reply) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const customerId = uuidSchema.parse((request.params as { customerId: string }).customerId);

    const revealed = await withTenant(app.db, request.auth, async (tx) => {
      const [customer] = await tx.select({
        id: customers.id,
        identityCiphertext: customers.identityCiphertext,
      }).from(customerProperties)
        .innerJoin(customers, eq(customers.id, customerProperties.customerId))
        .where(and(
          eq(customers.id, customerId),
          eq(customers.tenantId, request.auth.tenantId),
          eq(customerProperties.propertyId, query.propertyId),
        ))
        .limit(1);
      if (!customer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");
      if (!customer.identityCiphertext) throw new AppError(409, "CONFLICT", "Müşterinin kayıtlı kimlik veya pasaport numarası bulunmuyor.");

      let identityNumber: string;
      try {
        identityNumber = decryptSensitiveValue(customer.identityCiphertext, app.config.PII_ENCRYPTION_KEY);
      } catch {
        // A rotated/mismatched key or damaged ciphertext must never surface as a generic response or a false reveal audit.
        throw new AppError(409, "CONFLICT", "Kimlik bilgisi mevcut şifreleme anahtarıyla açılamadı. Bilgiyi yeniden kaydedin veya sistem yöneticisine başvurun.");
      }

      try {
        await tx.insert(auditLogs).values({
          tenantId: request.auth.tenantId,
          propertyId: query.propertyId,
          actorUserId: request.auth.userId,
          action: "customer.identity_revealed",
          entityType: "customer",
          entityId: customer.id,
          // The audit record captures purpose and scope without ever copying the revealed value.
          metadata: { purpose: "identity_verification" },
        });
      } catch {
        // Revealing without an audit trail is not allowed, even when decryption itself succeeds.
        throw new AppError(500, "INTERNAL_ERROR", "Kimlik görüntüleme kaydı oluşturulamadığı için bilgi gösterilemedi.");
      }

      return { identityNumber, expiresInSeconds: 30 };
    });

    reply.header("Cache-Control", "no-store, max-age=0");
    reply.header("Pragma", "no-cache");
    return sendData(request, revealed);
  });

  app.patch("/customers/:customerId", async (request) => {
    requireRoles(request, ["owner", "manager", "reception"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const input = updateCustomerSchema.parse(request.body);
    const customerId = (request.params as { customerId: string }).customerId;

    const updated = await withTenant(app.db, request.auth, async (tx) => {
      const [accessibleCustomer] = await tx.select({
        id: customers.id,
        archivedAt: customers.archivedAt,
        identityType: customers.identityType,
        identityCiphertext: customers.identityCiphertext,
      }).from(customerProperties)
        .innerJoin(customers, eq(customers.id, customerProperties.customerId))
        .where(and(eq(customers.id, customerId), eq(customerProperties.propertyId, query.propertyId))).limit(1);
      if (!accessibleCustomer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");
      if (accessibleCustomer.archivedAt) throw new AppError(409, "CUSTOMER_ARCHIVED", "Arşivlenmiş müşteri düzenlenemez. Önce kaydı geri yükleyin.");
      if (accessibleCustomer.identityCiphertext && input.identityType && input.identityType !== accessibleCustomer.identityType && !input.identityNumber) {
        throw new AppError(400, "VALIDATION_ERROR", "Belge türü değiştirildiğinde yeni kimlik veya pasaport numarası da girilmelidir.");
      }
      const normalizedEmail = normalizeCustomerEmail(input.email);
      if (normalizedEmail) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerEmailLockKey(request.auth.tenantId, normalizedEmail)}, 0))`);
        const [duplicateEmail] = await tx.select({ id: customers.id }).from(customers).where(and(
          eq(customers.tenantId, request.auth.tenantId),
          ne(customers.id, customerId),
          eq(customers.normalizedEmail, normalizedEmail),
        )).limit(1);
        if (duplicateEmail) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu e-posta adresi başka bir müşteride kayıtlı. Mevcut müşteriyi seçin veya farklı bir e-posta kullanın.");
      }
      const identityHash = input.identityNumber ? hashSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : null;
      if (identityHash) {
        const identityType = input.identityType ?? "national_id";
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${getCustomerIdentityLockKey(request.auth.tenantId, identityType, identityHash)}, 0))`);
        const [duplicate] = await tx.select({ id: customers.id }).from(customers).where(and(
          eq(customers.tenantId, request.auth.tenantId),
          ne(customers.id, customerId),
          eq(customers.identityType, identityType),
          eq(customers.identityHash, identityHash),
        )).limit(1);
        if (duplicate) throw new AppError(409, "CUSTOMER_ALREADY_EXISTS", "Bu kimlik bilgisi başka bir müşteri kaydında kullanılıyor.");
      }
      const [row] = await tx.update(customers).set({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        normalizedEmail,
        normalizedPhone: normalizeCustomerPhone(input.phone),
        searchName: normalizeCustomerName(input.firstName, input.lastName),
        identityType: input.identityNumber ? input.identityType ?? "national_id" : undefined,
        identityCiphertext: input.identityNumber ? encryptSensitiveValue(input.identityNumber, app.config.PII_ENCRYPTION_KEY) : undefined,
        identityHash: input.identityNumber ? identityHash : undefined,
        version: sql`${customers.version} + 1`,
        updatedAt: new Date(),
      }).where(and(eq(customers.id, customerId), eq(customers.version, input.version))).returning({ id: customers.id, version: customers.version });
      if (!row) throw new AppError(409, "VERSION_CONFLICT", "Müşteri başka bir kullanıcı tarafından güncellendi. Sayfayı yenileyip tekrar deneyin.");
      await tx.insert(auditLogs).values({
        tenantId: request.auth.tenantId,
        propertyId: query.propertyId,
        actorUserId: request.auth.userId,
        action: "customer.updated",
        entityType: "customer",
        entityId: customerId,
        // PII values are intentionally excluded from audit metadata.
        metadata: { profileFieldsChanged: true, identityReplaced: Boolean(input.identityNumber), previousVersion: input.version },
      });
      return row;
    });
    return sendData(request, updated);
  });

  app.post("/customers/:customerId/archive", async (request) => {
    requireRoles(request, ["owner"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const input = customerActionSchema.parse(request.body);
    const customerId = (request.params as { customerId: string }).customerId;

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [accessibleCustomer] = await tx.select({ customerId: customerProperties.customerId }).from(customerProperties).where(and(
        eq(customerProperties.propertyId, query.propertyId),
        eq(customerProperties.customerId, customerId),
      )).limit(1);
      if (!accessibleCustomer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");
      const activeBookings = await tx.select({ id: bookings.id }).from(bookingGuests)
        .innerJoin(bookings, eq(bookings.id, bookingGuests.bookingId))
        .where(and(eq(bookingGuests.customerId, customerId), inArray(bookings.status, [...activeBookingStatuses])))
        .limit(1);
      if (activeBookings.length > 0) throw new AppError(409, "CUSTOMER_HAS_ACTIVE_BOOKING", "Aktif veya yaklaşan rezervasyonu bulunan müşteri arşivlenemez.");
      const [customer] = await tx.update(customers).set({
        archivedAt: new Date(),
        version: sql`${customers.version} + 1`,
        updatedAt: new Date(),
      }).where(and(eq(customers.id, customerId), eq(customers.version, input.version), isNull(customers.archivedAt)))
        .returning({ id: customers.id, version: customers.version });
      if (!customer) throw new AppError(409, "VERSION_CONFLICT", "Müşteri kaydı değişti veya zaten arşivlendi.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId: query.propertyId, actorUserId: request.auth.userId, action: "customer.archived", entityType: "customer", entityId: customerId, metadata: { previousVersion: input.version } });
      return customer;
    });
    return sendData(request, result);
  });

  app.post("/customers/:customerId/restore", async (request) => {
    requireRoles(request, ["owner"]);
    const query = customerDetailQuerySchema.parse(request.query);
    requireProperty(request, query.propertyId);
    const input = customerActionSchema.parse(request.body);
    const customerId = (request.params as { customerId: string }).customerId;

    const result = await withTenant(app.db, request.auth, async (tx) => {
      const [accessibleCustomer] = await tx.select({ customerId: customerProperties.customerId }).from(customerProperties).where(and(
        eq(customerProperties.propertyId, query.propertyId),
        eq(customerProperties.customerId, customerId),
      )).limit(1);
      if (!accessibleCustomer) throw new AppError(404, "NOT_FOUND", "Müşteri bulunamadı.");
      const [customer] = await tx.update(customers).set({
        archivedAt: null,
        version: sql`${customers.version} + 1`,
        updatedAt: new Date(),
      }).where(and(eq(customers.id, customerId), eq(customers.version, input.version), isNotNull(customers.archivedAt)))
        .returning({ id: customers.id, version: customers.version });
      if (!customer) throw new AppError(409, "VERSION_CONFLICT", "Müşteri kaydı değişti veya zaten aktif durumda.");
      await tx.insert(auditLogs).values({ tenantId: request.auth.tenantId, propertyId: query.propertyId, actorUserId: request.auth.userId, action: "customer.restored", entityType: "customer", entityId: customerId, metadata: { previousVersion: input.version } });
      return customer;
    });
    return sendData(request, result);
  });
};

export default customerRoutes;
