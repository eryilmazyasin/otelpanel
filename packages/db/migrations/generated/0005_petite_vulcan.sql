ALTER TABLE "booking_rooms" ADD COLUMN "base_nightly_rate_minor" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_rooms" ADD COLUMN "rate_source" varchar(30) DEFAULT 'room_type_default' NOT NULL;--> statement-breakpoint
ALTER TABLE "room_types" ADD COLUMN "default_nightly_rate_minor" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "booking_rooms" SET "base_nightly_rate_minor" = "nightly_rate_minor", "rate_source" = 'legacy';--> statement-breakpoint
ALTER TABLE "booking_rooms" ADD CONSTRAINT "booking_rooms_rate_source_check" CHECK ("booking_rooms"."rate_source" in ('room_type_default', 'manual_override', 'legacy'));
