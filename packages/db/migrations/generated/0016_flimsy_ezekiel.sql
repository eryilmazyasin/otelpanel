CREATE TABLE "tga_monthly_draft_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"report_month" varchar(7) NOT NULL,
	"revision" integer NOT NULL,
	"content_hash" varchar(64) NOT NULL,
	"report_payload" jsonb NOT NULL,
	"source_summary" jsonb NOT NULL,
	"open_days" integer NOT NULL,
	"average_net_eur_price" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tga_monthly_draft_snapshots_tenant_property_month_revision_unique" UNIQUE("tenant_id","property_id","report_month","revision"),
	CONSTRAINT "tga_monthly_draft_snapshots_tenant_property_month_hash_unique" UNIQUE("tenant_id","property_id","report_month","content_hash")
);
--> statement-breakpoint
ALTER TABLE "tga_monthly_draft_snapshots" ADD CONSTRAINT "tga_monthly_draft_snapshots_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tga_monthly_draft_snapshots" ADD CONSTRAINT "tga_monthly_draft_snapshots_property_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tga_monthly_draft_snapshots_lookup_idx" ON "tga_monthly_draft_snapshots" USING btree ("property_id","report_month","created_at");