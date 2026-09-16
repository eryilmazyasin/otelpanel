CREATE TYPE "public"."tga_submission_environment" AS ENUM('test', 'live');--> statement-breakpoint
CREATE TYPE "public"."tga_submission_status" AS ENUM('sending', 'accepted', 'rejected', 'outcome_unknown');--> statement-breakpoint
CREATE TABLE "tga_monthly_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"report_month" varchar(7) NOT NULL,
	"environment" "tga_submission_environment" DEFAULT 'test' NOT NULL,
	"attempt_number" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"payload_hash" varchar(64) NOT NULL,
	"status" "tga_submission_status" DEFAULT 'sending' NOT NULL,
	"http_status" integer,
	"request_id" uuid,
	"api_version" varchar(100),
	"message" text,
	"errors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"raw_response" jsonb,
	"created_by" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "property_tga_settings" ADD COLUMN "facility_id" uuid;--> statement-breakpoint
ALTER TABLE "tga_monthly_submissions" ADD CONSTRAINT "tga_monthly_submissions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tga_monthly_submissions" ADD CONSTRAINT "tga_monthly_submissions_property_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tga_monthly_submissions" ADD CONSTRAINT "tga_monthly_submissions_snapshot_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."tga_monthly_draft_snapshots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tga_monthly_submissions_lookup_idx" ON "tga_monthly_submissions" USING btree ("property_id","report_month","started_at");