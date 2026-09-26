CREATE TABLE "demo_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_name" varchar(120) NOT NULL,
	"hotel_name" varchar(200) NOT NULL,
	"email" varchar(320) NOT NULL,
	"phone" varchar(30),
	"room_count" integer,
	"message" varchar(1000),
	"consent_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "demo_requests_created_idx" ON "demo_requests" USING btree ("created_at");
--> statement-breakpoint
-- The landing lead inbox is not tenant-scoped; keep it inaccessible to the PMS app role.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otelpanel_app') THEN
    REVOKE ALL ON TABLE "demo_requests" FROM otelpanel_app;
  END IF;
END
$$;
