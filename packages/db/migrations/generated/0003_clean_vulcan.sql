-- Existing temporary holds become confirmed reservations so removing the enum value cannot discard bookings or release rooms unexpectedly.
ALTER TABLE "booking_rooms" DROP CONSTRAINT "booking_rooms_no_overlap";--> statement-breakpoint
UPDATE "bookings" SET "status" = 'confirmed' WHERE "status" = 'tentative';--> statement-breakpoint
UPDATE "booking_rooms" SET "occupancy_status" = 'confirmed' WHERE "occupancy_status" = 'tentative';--> statement-breakpoint
ALTER TABLE "booking_rooms" ALTER COLUMN "occupancy_status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'confirmed'::text;--> statement-breakpoint
DROP TYPE "public"."booking_status";--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show');--> statement-breakpoint
ALTER TABLE "booking_rooms" ALTER COLUMN "occupancy_status" SET DATA TYPE "public"."booking_status" USING "occupancy_status"::"public"."booking_status";--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'confirmed'::"public"."booking_status";--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "status" SET DATA TYPE "public"."booking_status" USING "status"::"public"."booking_status";--> statement-breakpoint
-- Only reservations that actively consume inventory participate in the atomic room-overlap guard.
ALTER TABLE "booking_rooms" ADD CONSTRAINT "booking_rooms_no_overlap"
EXCLUDE USING gist (
  "room_id" WITH =,
  daterange("check_in", "check_out", '[)') WITH &&
)
WHERE ("occupancy_status" IN ('confirmed', 'checked_in'));
