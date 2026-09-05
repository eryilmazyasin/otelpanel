CREATE TYPE "public"."occupancy_type" AS ENUM('adult', 'child');--> statement-breakpoint
ALTER TABLE "booking_guests" DROP CONSTRAINT "booking_guests_tenant_id_booking_id_bookings_tenant_id_id_fk";
--> statement-breakpoint
ALTER TABLE "booking_guests" ADD COLUMN "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_guests" ADD COLUMN "property_id" uuid;--> statement-breakpoint
ALTER TABLE "booking_guests" ADD COLUMN "room_id" uuid;--> statement-breakpoint
ALTER TABLE "booking_guests" ADD COLUMN "occupancy_type" "occupancy_type" DEFAULT 'adult' NOT NULL;--> statement-breakpoint
UPDATE "booking_guests" AS bg
SET
  "property_id" = (
    SELECT candidate."property_id" FROM "booking_rooms" AS candidate
    WHERE candidate."tenant_id" = bg."tenant_id" AND candidate."booking_id" = bg."booking_id"
    ORDER BY candidate."created_at", candidate."id" LIMIT 1
  ),
  "room_id" = (
    SELECT candidate."room_id" FROM "booking_rooms" AS candidate
    WHERE candidate."tenant_id" = bg."tenant_id" AND candidate."booking_id" = bg."booking_id"
    ORDER BY candidate."created_at", candidate."id" LIMIT 1
  );--> statement-breakpoint
ALTER TABLE "booking_guests" ALTER COLUMN "property_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_guests" ALTER COLUMN "room_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_rooms" ADD CONSTRAINT "booking_rooms_assignment_unique" UNIQUE("tenant_id","property_id","booking_id","room_id");--> statement-breakpoint
ALTER TABLE "booking_guests" ADD CONSTRAINT "booking_guests_room_assignment_fk" FOREIGN KEY ("tenant_id","property_id","booking_id","room_id") REFERENCES "public"."booking_rooms"("tenant_id","property_id","booking_id","room_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_booking_guest_capacity() RETURNS trigger AS $$
DECLARE
  adult_limit integer;
  child_limit integer;
  assigned_count integer;
BEGIN
  -- Serializes assignments to the same booking room so concurrent requests cannot exceed capacity.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.booking_id::text || ':' || NEW.room_id::text, 0));

  SELECT rt.capacity_adults, rt.capacity_children
  INTO adult_limit, child_limit
  FROM rooms r
  INNER JOIN room_types rt ON rt.tenant_id = r.tenant_id AND rt.id = r.room_type_id
  WHERE r.tenant_id = NEW.tenant_id AND r.property_id = NEW.property_id AND r.id = NEW.room_id;

  IF adult_limit IS NULL THEN
    RAISE EXCEPTION 'Assigned room could not be found' USING ERRCODE = '23503';
  END IF;

  SELECT count(*) INTO assigned_count
  FROM booking_guests bg
  WHERE bg.booking_id = NEW.booking_id
    AND bg.room_id = NEW.room_id
    AND bg.occupancy_type = NEW.occupancy_type
    AND bg.id <> NEW.id;

  IF NEW.occupancy_type = 'adult' AND assigned_count >= adult_limit THEN
    RAISE EXCEPTION 'Adult capacity exceeded for room' USING ERRCODE = '23514';
  END IF;
  IF NEW.occupancy_type = 'child' AND assigned_count >= child_limit THEN
    RAISE EXCEPTION 'Child capacity exceeded for room' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER booking_guest_capacity_trigger
BEFORE INSERT OR UPDATE OF room_id, occupancy_type ON booking_guests
FOR EACH ROW EXECUTE FUNCTION enforce_booking_guest_capacity();--> statement-breakpoint
DROP POLICY "tenant_isolation" ON "booking_guests";--> statement-breakpoint
CREATE POLICY property_isolation ON "booking_guests"
USING (
  "tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid
  AND "property_id" = nullif(current_setting('app.property_id', true), '')::uuid
)
WITH CHECK (
  "tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid
  AND "property_id" = nullif(current_setting('app.property_id', true), '')::uuid
);
