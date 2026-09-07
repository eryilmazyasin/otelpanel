CREATE TABLE "property_business_day_cutoff_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"business_day_cutoff" time NOT NULL,
	"effective_from" date NOT NULL,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "property_business_day_cutoff_history" ADD CONSTRAINT "property_business_day_cutoff_history_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_business_day_cutoff_history" ADD CONSTRAINT "property_business_day_cutoff_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_business_day_cutoff_history" ADD CONSTRAINT "property_business_day_cutoff_history_tenant_id_property_id_properties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","property_id") REFERENCES "public"."properties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "property_business_day_cutoff_history_lookup_idx" ON "property_business_day_cutoff_history" USING btree ("property_id","effective_from","created_at");--> statement-breakpoint
INSERT INTO "property_business_day_cutoff_history" (
	"tenant_id",
	"property_id",
	"business_day_cutoff",
	"effective_from",
	"created_at"
)
SELECT
	"property"."tenant_id",
	"property"."id",
	coalesce((
		SELECT nullif("audit"."metadata" ->> 'previousBusinessDayCutoff', '')::time
		FROM "audit_logs" AS "audit"
		WHERE "audit"."property_id" = "property"."id"
			AND "audit"."action" = 'property.operations_updated'
		ORDER BY "audit"."created_at" ASC
		LIMIT 1
	), "property"."business_day_cutoff"),
	DATE '1970-01-01',
	"property"."created_at"
FROM "properties" AS "property";--> statement-breakpoint
INSERT INTO "property_business_day_cutoff_history" (
	"tenant_id",
	"property_id",
	"business_day_cutoff",
	"effective_from",
	"changed_by",
	"created_at"
)
SELECT
	"audit"."tenant_id",
	"audit"."property_id",
	("audit"."metadata" ->> 'businessDayCutoff')::time,
	("audit"."created_at" AT TIME ZONE "property"."timezone")::date,
	"audit"."actor_user_id",
	"audit"."created_at"
FROM "audit_logs" AS "audit"
INNER JOIN "properties" AS "property" ON "property"."id" = "audit"."property_id"
WHERE "audit"."action" = 'property.operations_updated'
	AND "audit"."metadata" ->> 'businessDayCutoff' ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$';--> statement-breakpoint
CREATE TRIGGER property_business_day_cutoff_history_immutable
BEFORE UPDATE OR DELETE ON "property_business_day_cutoff_history"
FOR EACH ROW EXECUTE FUNCTION prevent_immutable_row_change();--> statement-breakpoint
ALTER TABLE "property_business_day_cutoff_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "property_business_day_cutoff_history" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY tenant_isolation ON "property_business_day_cutoff_history"
USING ("tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid)
WITH CHECK ("tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid);--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otelpanel_app') THEN
		GRANT SELECT, INSERT, UPDATE, DELETE ON "property_business_day_cutoff_history" TO otelpanel_app;
	END IF;
END
$$;
