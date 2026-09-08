-- A room move creates multiple dated room segments for one reservation, so guest assignment can no longer depend on a unique booking-room pair.
ALTER TABLE "booking_guests" DROP CONSTRAINT "booking_guests_room_assignment_fk";--> statement-breakpoint
ALTER TABLE "booking_rooms" DROP CONSTRAINT "booking_rooms_assignment_unique";--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_booking_guest_room_assignment() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM booking_rooms br
    WHERE br.tenant_id = NEW.tenant_id
      AND br.property_id = NEW.property_id
      AND br.booking_id = NEW.booking_id
      AND br.room_id = NEW.room_id
      AND br.occupancy_status IN ('confirmed', 'checked_in')
  ) THEN
    RAISE EXCEPTION 'Assigned active booking room could not be found' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER booking_guest_room_assignment_trigger
BEFORE INSERT OR UPDATE OF room_id, booking_id, property_id, tenant_id ON booking_guests
FOR EACH ROW EXECUTE FUNCTION enforce_booking_guest_room_assignment();
