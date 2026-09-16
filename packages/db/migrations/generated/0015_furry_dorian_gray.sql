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
	CONSTRAINT "actual_stay_segments_date_range_check" CHECK ("actual_stay_segments"."ended_on" is null or "actual_stay_segments"."ended_on" >= "actual_stay_segments"."started_on")
);
--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_booking_fk" FOREIGN KEY ("tenant_id","property_id","booking_id") REFERENCES "public"."bookings"("tenant_id","property_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_booking_room_fk" FOREIGN KEY ("tenant_id","property_id","booking_room_id") REFERENCES "public"."booking_rooms"("tenant_id","property_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "actual_stay_segments" ADD CONSTRAINT "actual_stay_segments_room_fk" FOREIGN KEY ("tenant_id","property_id","room_id") REFERENCES "public"."rooms"("tenant_id","property_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "actual_stay_segments_property_date_idx" ON "actual_stay_segments" USING btree ("property_id","started_on","ended_on");--> statement-breakpoint
CREATE INDEX "actual_stay_segments_booking_idx" ON "actual_stay_segments" USING btree ("booking_id","started_on");