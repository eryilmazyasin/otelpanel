CREATE TABLE "seasonal_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"room_type_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"weekday_nightly_rate_minor" bigint NOT NULL,
	"weekend_nightly_rate_minor" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seasonal_rates_tenant_id_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "seasonal_rates_date_range_check" CHECK ("seasonal_rates"."ends_on" > "seasonal_rates"."starts_on"),
	CONSTRAINT "seasonal_rates_weekday_rate_nonnegative_check" CHECK ("seasonal_rates"."weekday_nightly_rate_minor" >= 0),
	CONSTRAINT "seasonal_rates_weekend_rate_nonnegative_check" CHECK ("seasonal_rates"."weekend_nightly_rate_minor" >= 0)
);
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "booking_rooms" DROP CONSTRAINT "booking_rooms_rate_source_check";--> statement-breakpoint
ALTER TABLE "seasonal_rates" ADD CONSTRAINT "seasonal_rates_property_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasonal_rates" ADD CONSTRAINT "seasonal_rates_room_type_fk" FOREIGN KEY ("tenant_id","room_type_id") REFERENCES "public"."room_types"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "seasonal_rates_room_type_dates_idx" ON "seasonal_rates" USING btree ("room_type_id","starts_on","ends_on");--> statement-breakpoint
ALTER TABLE "seasonal_rates" ADD CONSTRAINT "seasonal_rates_room_type_period_excl" EXCLUDE USING gist ("tenant_id" WITH =, "property_id" WITH =, "room_type_id" WITH =, daterange("starts_on", "ends_on", '[)') WITH &&);--> statement-breakpoint
ALTER TABLE "seasonal_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY tenant_isolation ON "seasonal_rates" USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "booking_rooms" ADD CONSTRAINT "booking_rooms_rate_source_check" CHECK ("booking_rooms"."rate_source" in ('room_type_default', 'seasonal_rate', 'manual_override', 'legacy'));
