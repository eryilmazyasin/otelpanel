import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const roleEnum = pgEnum("membership_role", ["owner", "manager", "reception", "housekeeping"]);
export const bookingStatusEnum = pgEnum("booking_status", ["confirmed", "checked_in", "checked_out", "cancelled", "no_show"]);
export const housekeepingStatusEnum = pgEnum("housekeeping_status", ["clean", "dirty", "in_progress", "inspected", "out_of_service"]);
export const identityTypeEnum = pgEnum("identity_type", ["national_id", "passport", "other"]);
export const occupancyTypeEnum = pgEnum("occupancy_type", ["adult", "child"]);
export const folioEntryTypeEnum = pgEnum("folio_entry_type", ["room_charge", "extra", "discount", "payment", "refund", "reversal"]);
export const tgaSubmissionEnvironmentEnum = pgEnum("tga_submission_environment", ["test", "live"]);
export const tgaSubmissionStatusEnum = pgEnum("tga_submission_status", ["sending", "accepted", "rejected", "outcome_unknown"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 100 }).notNull(),
  email: varchar("email", { length: 320 }),
  name: varchar("name", { length: 200 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  mustChangePassword: boolean("must_change_password").default(false).notNull(),
  sessionVersion: integer("session_version").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
}, (table) => [
  uniqueIndex("users_username_lower_uidx").on(sql`lower(${table.username})`),
  uniqueIndex("users_email_lower_uidx").on(sql`lower(${table.email})`),
]);

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 200 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
});

export const tenantMemberships = pgTable("tenant_memberships", {
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  role: roleEnum("role").notNull(),
  ...timestamps,
}, (table) => [unique("tenant_memberships_pk").on(table.tenantId, table.userId), index("tenant_memberships_user_idx").on(table.userId)]);

export const properties = pgTable("properties", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  name: varchar("name", { length: 200 }).notNull(),
  timezone: varchar("timezone", { length: 100 }).default("Europe/Istanbul").notNull(),
  businessDayCutoff: time("business_day_cutoff").default("04:00:00").notNull(),
  currency: varchar("currency", { length: 3 }).default("TRY").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
}, (table) => [unique("properties_tenant_id_id_unique").on(table.tenantId, table.id)]);

// These are official capacity values supplied by the property, not inventory-derived counts.
export const propertyTgaSettings = pgTable("property_tga_settings", {
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  facilityId: uuid("facility_id"),
  provinceCode: varchar("province_code", { length: 10 }),
  districtCode: varchar("district_code", { length: 10 }),
  officialRoomCount: integer("official_room_count"),
  officialBedCount: integer("official_bed_count"),
  isEnabled: boolean("is_enabled").default(false).notNull(),
  ...timestamps,
}, (table) => [
  unique("property_tga_settings_pk").on(table.tenantId, table.propertyId),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
]);

export const propertyTgaCredentials = pgTable("property_tga_credentials", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  environment: tgaSubmissionEnvironmentEnum("environment").notNull().default("test"),
  apiKeyCiphertext: text("api_key_ciphertext").notNull(),
  credentialVersion: integer("credential_version").notNull().default(1),
  encryptionKeyVersion: integer("encryption_key_version").notNull().default(1),
  createdBy: uuid("created_by").references(() => users.id),
  updatedBy: uuid("updated_by").references(() => users.id),
  ...timestamps,
}, (table) => [
  unique("property_tga_credentials_tenant_property_environment_unique").on(table.tenantId, table.propertyId, table.environment),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id], name: "property_tga_credentials_property_fk" }),
  check("property_tga_credentials_credential_version_positive", sql`${table.credentialVersion} > 0`),
  index("property_tga_credentials_property_idx").on(table.propertyId, table.environment),
]);

export const tgaMonthlyDraftSnapshots = pgTable("tga_monthly_draft_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  reportMonth: varchar("report_month", { length: 7 }).notNull(),
  revision: integer("revision").notNull(),
  contentHash: varchar("content_hash", { length: 64 }).notNull(),
  reportPayload: jsonb("report_payload").$type<Record<string, unknown>>().notNull(),
  sourceSummary: jsonb("source_summary").$type<{ completedStayCount: number; roomSegmentCount: number; guestSegmentCount: number }>().notNull(),
  openDays: integer("open_days").notNull(),
  averageNetEurPrice: text("average_net_eur_price"),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  unique("tga_monthly_draft_snapshots_tenant_property_month_revision_unique").on(table.tenantId, table.propertyId, table.reportMonth, table.revision),
  unique("tga_monthly_draft_snapshots_tenant_property_month_hash_unique").on(table.tenantId, table.propertyId, table.reportMonth, table.contentHash),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id], name: "tga_monthly_draft_snapshots_property_fk" }),
  index("tga_monthly_draft_snapshots_lookup_idx").on(table.propertyId, table.reportMonth, table.createdAt),
]);

export const tgaMonthlySubmissions = pgTable("tga_monthly_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  snapshotId: uuid("snapshot_id").notNull(),
  reportMonth: varchar("report_month", { length: 7 }).notNull(),
  environment: tgaSubmissionEnvironmentEnum("environment").notNull().default("test"),
  attemptNumber: integer("attempt_number").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  payloadHash: varchar("payload_hash", { length: 64 }).notNull(),
  credentialVersion: integer("credential_version"),
  status: tgaSubmissionStatusEnum("status").notNull().default("sending"),
  httpStatus: integer("http_status"),
  requestId: varchar("request_id", { length: 200 }),
  apiVersion: varchar("api_version", { length: 100 }),
  message: text("message"),
  errors: jsonb("errors").$type<unknown[]>().notNull().default(sql`'[]'::jsonb`),
  rawResponse: jsonb("raw_response").$type<Record<string, unknown> | null>(),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id], name: "tga_monthly_submissions_property_fk" }),
  foreignKey({ columns: [table.snapshotId], foreignColumns: [tgaMonthlyDraftSnapshots.id], name: "tga_monthly_submissions_snapshot_fk" }),
  index("tga_monthly_submissions_lookup_idx").on(table.propertyId, table.reportMonth, table.startedAt),
]);

export const propertyBusinessDayCutoffHistory = pgTable("property_business_day_cutoff_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  propertyId: uuid("property_id").notNull(),
  businessDayCutoff: time("business_day_cutoff").notNull(),
  effectiveFrom: date("effective_from").notNull(),
  changedBy: uuid("changed_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
  index("property_business_day_cutoff_history_lookup_idx").on(table.propertyId, table.effectiveFrom, table.createdAt),
]);

export const propertyMemberships = pgTable("property_memberships", {
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id),
  role: roleEnum("role").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
}, (table) => [
  unique("property_memberships_pk").on(table.tenantId, table.propertyId, table.userId),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
]);

export const roomTypes = pgTable("room_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  capacityAdults: integer("capacity_adults").default(2).notNull(),
  capacityChildren: integer("capacity_children").default(0).notNull(),
  defaultNightlyRateMinor: bigint("default_nightly_rate_minor", { mode: "bigint" }).default(sql`0`).notNull(),
  ...timestamps,
}, (table) => [
  unique("room_types_tenant_id_id_unique").on(table.tenantId, table.id),
  unique("room_types_property_name_unique").on(table.propertyId, table.name),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
]);

export const seasonalRates = pgTable("seasonal_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  roomTypeId: uuid("room_type_id").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  weekdayNightlyRateMinor: bigint("weekday_nightly_rate_minor", { mode: "bigint" }).notNull(),
  weekendNightlyRateMinor: bigint("weekend_nightly_rate_minor", { mode: "bigint" }).notNull(),
  ...timestamps,
}, (table) => [
  unique("seasonal_rates_tenant_id_id_unique").on(table.tenantId, table.id),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id], name: "seasonal_rates_property_fk" }),
  foreignKey({ columns: [table.tenantId, table.roomTypeId], foreignColumns: [roomTypes.tenantId, roomTypes.id], name: "seasonal_rates_room_type_fk" }),
  check("seasonal_rates_date_range_check", sql`${table.endsOn} > ${table.startsOn}`),
  check("seasonal_rates_weekday_rate_nonnegative_check", sql`${table.weekdayNightlyRateMinor} >= 0`),
  check("seasonal_rates_weekend_rate_nonnegative_check", sql`${table.weekendNightlyRateMinor} >= 0`),
  index("seasonal_rates_room_type_dates_idx").on(table.roomTypeId, table.startsOn, table.endsOn),
]);

export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  roomTypeId: uuid("room_type_id").notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  floor: varchar("floor", { length: 30 }),
  isActive: boolean("is_active").default(true).notNull(),
  ...timestamps,
}, (table) => [
  unique("rooms_tenant_id_id_unique").on(table.tenantId, table.id),
  unique("rooms_tenant_property_id_unique").on(table.tenantId, table.propertyId, table.id),
  unique("rooms_property_name_unique").on(table.propertyId, table.name),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
  foreignKey({ columns: [table.tenantId, table.roomTypeId], foreignColumns: [roomTypes.tenantId, roomTypes.id] }),
]);

export const roomOutOfService = pgTable("room_out_of_service", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  roomId: uuid("room_id").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  reason: varchar("reason", { length: 250 }).notNull(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelledBy: uuid("cancelled_by").references(() => users.id),
  ...timestamps,
}, (table) => [
  foreignKey({ columns: [table.tenantId, table.roomId], foreignColumns: [rooms.tenantId, rooms.id] }),
  index("room_out_of_service_range_idx").on(table.roomId, table.startsOn, table.endsOn),
]);

export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  normalizedEmail: varchar("normalized_email", { length: 320 }),
  normalizedPhone: varchar("normalized_phone", { length: 30 }),
  searchName: varchar("search_name", { length: 220 }).notNull(),
  nationalityCode: varchar("nationality_code", { length: 3 }),
  identityType: identityTypeEnum("identity_type"),
  identityCiphertext: text("identity_ciphertext"),
  identityHash: varchar("identity_hash", { length: 64 }),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  version: integer("version").default(1).notNull(),
  ...timestamps,
}, (table) => [
  unique("customers_tenant_id_id_unique").on(table.tenantId, table.id),
  uniqueIndex("customers_tenant_email_uidx").on(table.tenantId, table.normalizedEmail),
  index("customers_normalized_phone_idx").on(table.tenantId, table.normalizedPhone),
  uniqueIndex("customers_tenant_identity_uidx").on(table.tenantId, table.identityType, table.identityHash),
]);

export const customerProperties = pgTable("customer_properties", {
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  customerId: uuid("customer_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  unique("customer_properties_pk").on(table.tenantId, table.propertyId, table.customerId),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
  foreignKey({ columns: [table.tenantId, table.customerId], foreignColumns: [customers.tenantId, customers.id] }),
  index("customer_properties_property_idx").on(table.propertyId, table.customerId),
]);

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  confirmationCode: varchar("confirmation_code", { length: 20 }).notNull(),
  status: bookingStatusEnum("status").default("confirmed").notNull(),
  currency: varchar("currency", { length: 3 }).default("TRY").notNull(),
  source: varchar("source", { length: 50 }).default("direct").notNull(),
  notes: text("notes"),
  isImportantNote: boolean("is_important_note").default(false).notNull(),
  cancellationReason: varchar("cancellation_reason", { length: 50 }),
  cancellationNote: varchar("cancellation_note", { length: 500 }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelledBy: uuid("cancelled_by").references(() => users.id),
  version: integer("version").default(1).notNull(),
  ...timestamps,
}, (table) => [
  unique("bookings_tenant_id_id_unique").on(table.tenantId, table.id),
  unique("bookings_tenant_property_id_unique").on(table.tenantId, table.propertyId, table.id),
  unique("bookings_property_code_unique").on(table.propertyId, table.confirmationCode),
  foreignKey({ columns: [table.tenantId, table.propertyId], foreignColumns: [properties.tenantId, properties.id] }),
  index("bookings_property_status_idx").on(table.propertyId, table.status),
]);

export const bookingRooms = pgTable("booking_rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  bookingId: uuid("booking_id").notNull(),
  roomId: uuid("room_id").notNull(),
  checkIn: date("check_in").notNull(),
  checkOut: date("check_out").notNull(),
  nightlyRateMinor: bigint("nightly_rate_minor", { mode: "bigint" }).notNull(),
  baseNightlyRateMinor: bigint("base_nightly_rate_minor", { mode: "bigint" }).default(sql`0`).notNull(),
  rateSource: varchar("rate_source", { length: 30 }).default("room_type_default").notNull(),
  occupancyStatus: bookingStatusEnum("occupancy_status").notNull(),
  ...timestamps,
}, (table) => [
  check("booking_rooms_rate_source_check", sql`${table.rateSource} in ('room_type_default', 'seasonal_rate', 'manual_override', 'legacy')`),
  foreignKey({ columns: [table.tenantId, table.propertyId, table.bookingId], foreignColumns: [bookings.tenantId, bookings.propertyId, bookings.id], name: "booking_rooms_booking_fk" }).onDelete("cascade"),
  foreignKey({ columns: [table.tenantId, table.propertyId, table.roomId], foreignColumns: [rooms.tenantId, rooms.propertyId, rooms.id], name: "booking_rooms_room_fk" }),
  index("booking_rooms_calendar_idx").on(table.propertyId, table.checkIn, table.checkOut),
]);

// Actual occupancy is separate from planned booking dates so reporting can use real stay days.
export const actualStaySegments = pgTable("actual_stay_segments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  bookingId: uuid("booking_id").notNull(),
  bookingRoomId: uuid("booking_room_id").notNull(),
  roomId: uuid("room_id").notNull(),
  startedOn: date("started_on").notNull(),
  endedOn: date("ended_on"),
  ...timestamps,
}, (table) => [
  unique("actual_stay_segments_tenant_property_id_unique").on(table.tenantId, table.propertyId, table.id),
  foreignKey({ columns: [table.tenantId, table.propertyId, table.bookingId], foreignColumns: [bookings.tenantId, bookings.propertyId, bookings.id], name: "actual_stay_segments_booking_fk" }).onDelete("cascade"),
  // Tenant/property ownership is enforced by booking_fk; this relation targets booking_rooms' primary key.
  foreignKey({ columns: [table.bookingRoomId], foreignColumns: [bookingRooms.id], name: "actual_stay_segments_booking_room_fk" }).onDelete("cascade"),
  foreignKey({ columns: [table.tenantId, table.propertyId, table.roomId], foreignColumns: [rooms.tenantId, rooms.propertyId, rooms.id], name: "actual_stay_segments_room_fk" }),
  check("actual_stay_segments_date_range_check", sql`${table.endedOn} is null or ${table.endedOn} >= ${table.startedOn}`),
  index("actual_stay_segments_property_date_idx").on(table.propertyId, table.startedOn, table.endedOn),
  index("actual_stay_segments_booking_idx").on(table.bookingId, table.startedOn),
]);

export const actualStayGuestSegments = pgTable("actual_stay_guest_segments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  bookingId: uuid("booking_id").notNull(),
  bookingGuestId: uuid("booking_guest_id").notNull(),
  actualStaySegmentId: uuid("actual_stay_segment_id").notNull(),
  customerId: uuid("customer_id").notNull(),
  nationalityCode: varchar("nationality_code", { length: 3 }),
  startedOn: date("started_on").notNull(),
  endedOn: date("ended_on"),
  ...timestamps,
}, (table) => [
  foreignKey({ columns: [table.tenantId, table.propertyId, table.bookingId], foreignColumns: [bookings.tenantId, bookings.propertyId, bookings.id], name: "actual_stay_guest_segments_booking_fk" }).onDelete("cascade"),
  // Parent primary keys are used here because Drizzle emits newly-added composite uniques after table FKs.
  foreignKey({ columns: [table.bookingGuestId], foreignColumns: [bookingGuests.id], name: "actual_stay_guest_segments_guest_fk" }).onDelete("cascade"),
  foreignKey({ columns: [table.actualStaySegmentId], foreignColumns: [actualStaySegments.id], name: "actual_stay_guest_segments_stay_fk" }).onDelete("cascade"),
  foreignKey({ columns: [table.tenantId, table.customerId], foreignColumns: [customers.tenantId, customers.id], name: "actual_stay_guest_segments_customer_fk" }),
  check("actual_stay_guest_segments_date_range_check", sql`${table.endedOn} is null or ${table.endedOn} >= ${table.startedOn}`),
  index("actual_stay_guest_segments_booking_date_idx").on(table.bookingId, table.startedOn, table.endedOn),
]);

export const bookingGuests = pgTable("booking_guests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  bookingId: uuid("booking_id").notNull(),
  roomId: uuid("room_id").notNull(),
  customerId: uuid("customer_id").notNull(),
  isPrimary: boolean("is_primary").default(false).notNull(),
  occupancyType: occupancyTypeEnum("occupancy_type").default("adult").notNull(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 30 }),
  nationalityCode: varchar("nationality_code", { length: 3 }),
  identityType: identityTypeEnum("identity_type"),
  identityCiphertext: text("identity_ciphertext"),
  identityHash: varchar("identity_hash", { length: 64 }),
  ...timestamps,
}, (table) => [
  unique("booking_guests_pk").on(table.bookingId, table.customerId),
  unique("booking_guests_tenant_property_id_unique").on(table.tenantId, table.propertyId, table.id),
  uniqueIndex("booking_guests_primary_uidx").on(table.bookingId).where(sql`${table.isPrimary} = true`),
  foreignKey({ columns: [table.tenantId, table.customerId], foreignColumns: [customers.tenantId, customers.id] }),
]);

export const folios = pgTable("folios", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  bookingId: uuid("booking_id").notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  isClosed: boolean("is_closed").default(false).notNull(),
  ...timestamps,
}, (table) => [
  unique("folios_tenant_id_id_unique").on(table.tenantId, table.id),
  unique("folios_tenant_property_id_unique").on(table.tenantId, table.propertyId, table.id),
  unique("folios_booking_unique").on(table.bookingId),
  foreignKey({ columns: [table.tenantId, table.bookingId], foreignColumns: [bookings.tenantId, bookings.id] }),
]);

export const folioEntries = pgTable("folio_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  folioId: uuid("folio_id").notNull(),
  type: folioEntryTypeEnum("type").notNull(),
  amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
  description: varchar("description", { length: 250 }).notNull(),
  category: varchar("category", { length: 50 }),
  paymentMethod: varchar("payment_method", { length: 50 }),
  reference: varchar("reference", { length: 100 }),
  reversesEntryId: uuid("reverses_entry_id"),
  businessDate: date("business_date"),
  businessDayCutoff: time("business_day_cutoff"),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  foreignKey({ columns: [table.tenantId, table.propertyId, table.folioId], foreignColumns: [folios.tenantId, folios.propertyId, folios.id] }),
  index("folio_entries_folio_idx").on(table.folioId, table.createdAt),
  index("folio_entries_cashier_idx").on(table.propertyId, table.businessDate, table.type, table.createdAt),
  check("folio_entries_cash_business_day_check", sql`${table.type} not in ('payment', 'refund') or (${table.businessDate} is not null and ${table.businessDayCutoff} is not null)`),
]);

export const roomHousekeeping = pgTable("room_housekeeping", {
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  roomId: uuid("room_id").notNull(),
  status: housekeepingStatusEnum("status").default("clean").notNull(),
  note: varchar("note", { length: 500 }),
  changedBy: uuid("changed_by").references(() => users.id),
  ...timestamps,
}, (table) => [
  unique("room_housekeeping_room_unique").on(table.roomId),
  foreignKey({ columns: [table.tenantId, table.roomId], foreignColumns: [rooms.tenantId, rooms.id] }),
]);

export const housekeepingHistory = pgTable("housekeeping_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id").notNull(),
  roomId: uuid("room_id").notNull(),
  fromStatus: housekeepingStatusEnum("from_status"),
  toStatus: housekeepingStatusEnum("to_status").notNull(),
  note: varchar("note", { length: 500 }),
  changedBy: uuid("changed_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("housekeeping_history_room_idx").on(table.roomId, table.createdAt)]);

export const refreshSessions = pgTable("refresh_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id),
  propertyId: uuid("property_id").notNull().references(() => properties.id),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Public demo inquiries are not tenant data; only the admin DB connection may access them.
export const demoRequests = pgTable("demo_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactName: varchar("contact_name", { length: 120 }).notNull(),
  hotelName: varchar("hotel_name", { length: 200 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 30 }),
  roomCount: integer("room_count"),
  message: varchar("message", { length: 1000 }),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("demo_requests_created_idx").on(table.createdAt)]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id"),
  actorUserId: uuid("actor_user_id").notNull().references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 80 }).notNull(),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("audit_logs_tenant_created_idx").on(table.tenantId, table.createdAt)]);

export const idempotencyKeys = pgTable("idempotency_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  key: varchar("key", { length: 120 }).notNull(),
  requestHash: varchar("request_hash", { length: 64 }).notNull(),
  responseStatus: integer("response_status"),
  responseBody: jsonb("response_body"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [unique("idempotency_tenant_key_unique").on(table.tenantId, table.key)]);

export const outboxEvents = pgTable("outbox_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  propertyId: uuid("property_id"),
  topic: varchar("topic", { length: 120 }).notNull(),
  aggregateId: uuid("aggregate_id"),
  payload: jsonb("payload").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
}, (table) => [index("outbox_unprocessed_idx").on(table.processedAt, table.occurredAt)]);
