DROP INDEX "customers_normalized_email_idx";--> statement-breakpoint
DROP INDEX "customers_identity_idx";--> statement-breakpoint
-- Keep every customer and booking relationship intact. The earliest profile retains a duplicated
-- identifier; later profiles are left in place for staff to complete with the correct information.
WITH "ranked_customer_emails" AS (
  SELECT
    "id",
    row_number() OVER (
      PARTITION BY "tenant_id", "normalized_email"
      ORDER BY "created_at", "id"
    ) AS "duplicate_rank"
  FROM "customers"
  WHERE "normalized_email" IS NOT NULL
)
UPDATE "customers" AS "customer"
SET
  "email" = NULL,
  "normalized_email" = NULL,
  "updated_at" = now()
FROM "ranked_customer_emails" AS "ranked"
WHERE "customer"."id" = "ranked"."id"
  AND "ranked"."duplicate_rank" > 1;--> statement-breakpoint
WITH "ranked_customer_identities" AS (
  SELECT
    "id",
    row_number() OVER (
      PARTITION BY "tenant_id", "identity_type", "identity_hash"
      ORDER BY "created_at", "id"
    ) AS "duplicate_rank"
  FROM "customers"
  WHERE "identity_type" IS NOT NULL AND "identity_hash" IS NOT NULL
)
UPDATE "customers" AS "customer"
SET
  "identity_type" = NULL,
  "identity_ciphertext" = NULL,
  "identity_hash" = NULL,
  "updated_at" = now()
FROM "ranked_customer_identities" AS "ranked"
WHERE "customer"."id" = "ranked"."id"
  AND "ranked"."duplicate_rank" > 1;--> statement-breakpoint
CREATE UNIQUE INDEX "customers_tenant_email_uidx" ON "customers" USING btree ("tenant_id","normalized_email");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_tenant_identity_uidx" ON "customers" USING btree ("tenant_id","identity_type","identity_hash");
