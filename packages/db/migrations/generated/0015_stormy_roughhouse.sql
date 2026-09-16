CREATE TABLE "actual_stay_guest_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"booking_id" uuid NOT NULL,
	"booking_guest_id" uuid NOT NULL,
	"actual_stay_segment_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"nationality_code" varchar(3),
	"started_on" date NOT NULL,
	"ended_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "actual_stay_guest_segments_date_range_check" CHECK ("actual_stay_guest_segments"."ended_on" is null or "actual_stay_guest_segments"."ended_on" >= "actual_stay_guest_segments"."started_on")
);
--> statement-breakpoint
CREATE TABLE "actual_stay_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"booking_id" uuid NOT NULL,
	"booking_room_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"started_on" date NOT NULL,
	"ended_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "actual_stay_segments_tenant_property_id_unique" UNIQUE("tenant_id","property_id","id"),
	CONSTRAINT "actual_stay_segments_date_range_check" CHECK ("actual_stay_segments"."ended_on" is null or "actual_stay_segments"."ended_on" >= "actual_stay_segments"."started_on")
);
--> statement-breakpoint
CREATE TABLE "property_tga_settings" (
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"province_code" varchar(10),
	"district_code" varchar(10),
	"official_room_count" integer,
	"official_bed_count" integer,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "property_tga_settings_pk" UNIQUE("tenant_id","property_id")
);
--> statement-breakpoint
ALTER TABLE "actual_stay_guest_segments" ADD CONSTRAINT "actual_stay_guest_segments_booking_fk" FOREIGN KEY ("tenant_id","property_id","booking_id") REFERENCES "public"."bookings"("tenant_id","property_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_guest_segments" ADD CONSTRAINT "actual_stay_guest_segments_guest_fk" FOREIGN KEY ("booking_guest_id") REFERENCES "public"."booking_guests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_guest_segments" ADD CONSTRAINT "actual_stay_guest_segments_stay_fk" FOREIGN KEY ("actual_stay_segment_id") REFERENCES "public"."actual_stay_segments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_guest_segments" ADD CONSTRAINT "actual_stay_guest_segments_customer_fk" FOREIGN KEY ("tenant_id","customer_id") REFERENCES "public"."customers"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_booking_fk" FOREIGN KEY ("tenant_id","property_id","booking_id") REFERENCES "public"."bookings"("tenant_id","property_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_booking_room_fk" FOREIGN KEY ("booking_room_id") REFERENCES "public"."booking_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_room_fk" FOREIGN KEY ("tenant_id","property_id","room_id") REFERENCES "public"."rooms"("tenant_id","property_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_tga_settings" ADD CONSTRAINT "property_tga_settings_tenant_id_property_id_properties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "actual_stay_guest_segments_booking_date_idx" ON "actual_stay_guest_segments" USING btree ("booking_id","started_on","ended_on");--> statement-breakpoint
CREATE INDEX "actual_stay_segments_property_date_idx" ON "actual_stay_segments" USING btree ("property_id","started_on","ended_on");--> statement-breakpoint
CREATE INDEX "actual_stay_segments_booking_idx" ON "actual_stay_segments" USING btree ("booking_id","started_on");--> statement-breakpoint
ALTER TABLE "booking_guests" ADD CONSTRAINT "booking_guests_tenant_property_id_unique" UNIQUE("tenant_id","property_id","id");