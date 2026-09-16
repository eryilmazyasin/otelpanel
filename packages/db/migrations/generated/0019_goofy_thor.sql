CREATE TABLE "property_tga_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"environment" "tga_submission_environment" DEFAULT 'test' NOT NULL,
	"api_key_ciphertext" text NOT NULL,
	"credential_version" integer DEFAULT 1 NOT NULL,
	"encryption_key_version" integer DEFAULT 1 NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "property_tga_credentials_tenant_property_environment_unique" UNIQUE("tenant_id","property_id","environment"),
	CONSTRAINT "property_tga_credentials_credential_version_positive" CHECK ("property_tga_credentials"."credential_version" > 0)
);
--> statement-breakpoint
ALTER TABLE "tga_monthly_submissions" ADD COLUMN "credential_version" integer;--> statement-breakpoint
ALTER TABLE "property_tga_credentials" ADD CONSTRAINT "property_tga_credentials_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_tga_credentials" ADD CONSTRAINT "property_tga_credentials_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_tga_credentials" ADD CONSTRAINT "property_tga_credentials_property_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "property_tga_credentials_property_idx" ON "property_tga_credentials" USING btree ("property_id","environment");