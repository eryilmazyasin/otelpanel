ALTER TABLE "folio_entries" ADD COLUMN "business_date" date;--> statement-breakpoint
ALTER TABLE "folio_entries" ADD COLUMN "business_day_cutoff" time;--> statement-breakpoint
ALTER TABLE "folio_entries" DISABLE TRIGGER "folio_entries_immutable";--> statement-breakpoint
UPDATE "folio_entries" AS "entry"
SET
  "business_date" = (("entry"."created_at" AT TIME ZONE "property"."timezone") - "property"."business_day_cutoff"::text::interval)::date,
  "business_day_cutoff" = "property"."business_day_cutoff"
FROM "properties" AS "property"
WHERE "entry"."property_id" = "property"."id"
  AND "entry"."tenant_id" = "property"."tenant_id"
  AND "entry"."type" IN ('payment', 'refund');--> statement-breakpoint
ALTER TABLE "folio_entries" ENABLE TRIGGER "folio_entries_immutable";--> statement-breakpoint
CREATE INDEX "folio_entries_cashier_idx" ON "folio_entries" USING btree ("property_id","business_date","type","created_at");--> statement-breakpoint
ALTER TABLE "folio_entries" ADD CONSTRAINT "folio_entries_cash_business_day_check" CHECK ("folio_entries"."type" not in ('payment', 'refund') or ("folio_entries"."business_date" is not null and "folio_entries"."business_day_cutoff" is not null));
