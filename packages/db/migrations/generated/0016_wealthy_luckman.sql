CREATE TABLE "property_tga_settings" (
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"province_code" varchar(10),
	"district_code" varchar(10),
	"official_room_count" integer,
	"official_bed_count" integer,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "property_tga_settings_pk" UNIQUE("tenant_id","property_id")
);
--> statement-breakpoint
ALTER TABLE "property_tga_settings" ADD CONSTRAINT "property_tga_settings_tenant_id_property_id_properties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;