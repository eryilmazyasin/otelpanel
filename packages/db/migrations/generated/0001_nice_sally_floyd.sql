CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
ALTER TABLE "guests" RENAME TO "customers";
--> statement-breakpoint
ALTER TABLE "customers" RENAME CONSTRAINT "guests_tenant_id_id_unique" TO "customers_tenant_id_id_unique";
--> statement-breakpoint
ALTER TABLE "booking_guests" RENAME COLUMN "guest_id" TO "customer_id";
--> statement-breakpoint
ALTER TABLE "booking_guests" DROP CONSTRAINT "booking_guests_tenant_id_guest_id_guests_tenant_id_id_fk";
--> statement-breakpoint
ALTER TABLE "booking_guests" ADD COLUMN "first_name" varchar(100);
ALTER TABLE "booking_guests" ADD COLUMN "last_name" varchar(100);
ALTER TABLE "booking_guests" ADD COLUMN "email" varchar(320);
ALTER TABLE "booking_guests" ADD COLUMN "phone" varchar(30);
ALTER TABLE "booking_guests" ADD COLUMN "nationality_code" varchar(3);
ALTER TABLE "booking_guests" ADD COLUMN "identity_type" "identity_type";
ALTER TABLE "booking_guests" ADD COLUMN "identity_ciphertext" text;
ALTER TABLE "booking_guests" ADD COLUMN "identity_hash" varchar(64);
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "normalized_email" varchar(320);
ALTER TABLE "customers" ADD COLUMN "normalized_phone" varchar(30);
ALTER TABLE "customers" ADD COLUMN "search_name" varchar(220);
ALTER TABLE "customers" ADD COLUMN "archived_at" timestamp with time zone;
ALTER TABLE "customers" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
UPDATE "customers"
SET
  "normalized_email" = NULLIF(lower(trim("email")), ''),
  "normalized_phone" = CASE
    WHEN length(regexp_replace("phone", '[^0-9]+', '', 'g')) = 14 AND regexp_replace("phone", '[^0-9]+', '', 'g') LIKE '0090%' THEN '90' || substring(regexp_replace("phone", '[^0-9]+', '', 'g') FROM 5)
    WHEN length(regexp_replace("phone", '[^0-9]+', '', 'g')) = 11 AND regexp_replace("phone", '[^0-9]+', '', 'g') LIKE '0%' THEN '90' || substring(regexp_replace("phone", '[^0-9]+', '', 'g') FROM 2)
    WHEN length(regexp_replace("phone", '[^0-9]+', '', 'g')) = 10 THEN '90' || regexp_replace("phone", '[^0-9]+', '', 'g')
    ELSE NULLIF(regexp_replace("phone", '[^0-9]+', '', 'g'), '')
  END,
  "search_name" = translate(lower(regexp_replace(trim("first_name" || ' ' || "last_name"), '\s+', ' ', 'g')), 'ışğüöç', 'isguoc');
--> statement-breakpoint
UPDATE "booking_guests" AS bg
SET
  "first_name" = c."first_name",
  "last_name" = c."last_name",
  "email" = c."email",
  "phone" = c."phone",
  "nationality_code" = c."nationality_code",
  "identity_type" = c."identity_type",
  "identity_ciphertext" = c."identity_ciphertext",
  "identity_hash" = c."identity_hash"
FROM "customers" AS c
WHERE c."tenant_id" = bg."tenant_id" AND c."id" = bg."customer_id";
--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "search_name" SET NOT NULL;
ALTER TABLE "booking_guests" ALTER COLUMN "first_name" SET NOT NULL;
ALTER TABLE "booking_guests" ALTER COLUMN "last_name" SET NOT NULL;
--> statement-breakpoint
CREATE TABLE "customer_properties" (
  "tenant_id" uuid NOT NULL,
  "property_id" uuid NOT NULL,
  "customer_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "customer_properties_pk" UNIQUE("tenant_id", "property_id", "customer_id"),
  CONSTRAINT "customer_properties_tenant_id_property_id_properties_tenant_id_id_fk"
    FOREIGN KEY ("tenant_id", "property_id") REFERENCES "properties" ("tenant_id", "id"),
  CONSTRAINT "customer_properties_tenant_id_customer_id_customers_tenant_id_id_fk"
    FOREIGN KEY ("tenant_id", "customer_id") REFERENCES "customers" ("tenant_id", "id")
);
--> statement-breakpoint
INSERT INTO "customer_properties" ("tenant_id", "property_id", "customer_id")
SELECT DISTINCT b."tenant_id", b."property_id", bg."customer_id"
FROM "booking_guests" AS bg
INNER JOIN "bookings" AS b ON b."tenant_id" = bg."tenant_id" AND b."id" = bg."booking_id"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
ALTER TABLE "booking_guests" ADD CONSTRAINT "booking_guests_tenant_id_customer_id_customers_tenant_id_id_fk"
  FOREIGN KEY ("tenant_id", "customer_id") REFERENCES "customers" ("tenant_id", "id");
--> statement-breakpoint
DROP INDEX "guests_identity_hash_idx";
CREATE INDEX "customers_identity_idx" ON "customers" ("tenant_id", "identity_type", "identity_hash");
CREATE INDEX "customers_normalized_email_idx" ON "customers" ("tenant_id", "normalized_email");
CREATE INDEX "customers_normalized_phone_idx" ON "customers" ("tenant_id", "normalized_phone");
CREATE INDEX "customers_search_name_trgm_idx" ON "customers" USING gin ("search_name" gin_trgm_ops);
CREATE INDEX "customer_properties_property_idx" ON "customer_properties" ("property_id", "customer_id");
CREATE UNIQUE INDEX "booking_guests_primary_uidx" ON "booking_guests" ("booking_id") WHERE "is_primary" = true;
--> statement-breakpoint
ALTER TABLE "customer_properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_properties" FORCE ROW LEVEL SECURITY;
CREATE POLICY property_isolation ON "customer_properties"
USING (
  "tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid
  AND "property_id" = nullif(current_setting('app.property_id', true), '')::uuid
)
WITH CHECK (
  "tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid
  AND "property_id" = nullif(current_setting('app.property_id', true), '')::uuid
);
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otelpanel_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "customer_properties" TO otelpanel_app;
  END IF;
END
$$;
