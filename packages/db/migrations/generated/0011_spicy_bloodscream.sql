ALTER TABLE "room_out_of_service" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "room_out_of_service" ADD COLUMN "cancelled_by" uuid;--> statement-breakpoint
ALTER TABLE "room_out_of_service" ADD CONSTRAINT "room_out_of_service_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;