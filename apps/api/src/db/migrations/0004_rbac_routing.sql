CREATE EXTENSION IF NOT EXISTS "postgis";

ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'SYSTEM_ADMIN';
ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'PROVINCIAL_COMMANDER';
ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'DISTRICT_COMMANDER';
ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'STATION_SUPERVISOR';
ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'INVESTIGATING_OFFICER';
ALTER TYPE "public"."officer_role" ADD VALUE IF NOT EXISTS 'AUDITOR';

ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "address" text;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "latitude" double precision;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "longitude" double precision;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "active" boolean DEFAULT true NOT NULL;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "simulated" boolean DEFAULT true NOT NULL;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "administrative_district_id" uuid;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "police_district_id" uuid;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "parent_unit_id" uuid;
ALTER TABLE "stations" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "routing_status" text DEFAULT 'PENDING_REVIEW' NOT NULL;
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "routing_reason" text;
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "location_privacy" text DEFAULT 'area' NOT NULL;
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "administrative_district_id" uuid;
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "police_district_id" uuid;
ALTER TABLE "reports" ALTER COLUMN "station_id" DROP NOT NULL;

CREATE TABLE IF NOT EXISTS "administrative_districts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "code" text NOT NULL UNIQUE,
  "province" text DEFAULT 'Lusaka' NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "organisational_units" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "code" text NOT NULL UNIQUE,
  "unit_type" text NOT NULL,
  "parent_unit_id" uuid,
  "administrative_district_id" uuid REFERENCES "administrative_districts"("id"),
  "active" boolean DEFAULT true NOT NULL,
  "simulated" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "police_districts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "code" text NOT NULL UNIQUE,
  "division_id" uuid REFERENCES "organisational_units"("id"),
  "administrative_district_id" uuid REFERENCES "administrative_districts"("id"),
  "active" boolean DEFAULT true NOT NULL,
  "simulated" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL UNIQUE,
  "description" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "role_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "role" text NOT NULL,
  "permission_id" uuid NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "role_permissions_role_permission_idx" ON "role_permissions" ("role","permission_id");

CREATE TABLE IF NOT EXISTS "officer_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "officer_id" uuid NOT NULL REFERENCES "officers"("id") ON DELETE CASCADE,
  "role" text NOT NULL,
  "organisational_unit_id" uuid,
  "station_id" uuid REFERENCES "stations"("id"),
  "police_district_id" uuid REFERENCES "police_districts"("id"),
  "administrative_district_id" uuid REFERENCES "administrative_districts"("id"),
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "officer_assignments_officer_idx" ON "officer_assignments" ("officer_id","active");

CREATE TABLE IF NOT EXISTS "station_jurisdictions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "station_id" uuid NOT NULL REFERENCES "stations"("id") ON DELETE CASCADE,
  "administrative_district_id" uuid REFERENCES "administrative_districts"("id"),
  "boundary" geography(Polygon,4326),
  "is_active" boolean DEFAULT true NOT NULL,
  "simulated" boolean DEFAULT true NOT NULL,
  "effective_from" timestamp with time zone DEFAULT now() NOT NULL,
  "effective_to" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "station_jurisdictions_boundary_gix" ON "station_jurisdictions" USING GIST ("boundary");

CREATE TABLE IF NOT EXISTS "area_station_mappings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "area_code" text NOT NULL REFERENCES "areas"("code") ON DELETE CASCADE,
  "station_id" uuid NOT NULL REFERENCES "stations"("id") ON DELETE CASCADE,
  "is_active" boolean DEFAULT true NOT NULL,
  "simulated" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "area_station_mappings_active_idx" ON "area_station_mappings" ("area_code","station_id");

CREATE TABLE IF NOT EXISTS "report_assignments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "report_id" uuid NOT NULL REFERENCES "reports"("id") ON DELETE CASCADE,
  "assigned_station_id" uuid NOT NULL REFERENCES "stations"("id"),
  "assigned_officer_id" uuid REFERENCES "officers"("id"),
  "assigned_by_officer_id" uuid NOT NULL REFERENCES "officers"("id"),
  "assignment_type" text NOT NULL,
  "assignment_status" text DEFAULT 'active' NOT NULL,
  "reason" text NOT NULL,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  "accepted_at" timestamp with time zone,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "report_assignments_report_idx" ON "report_assignments" ("report_id","assignment_status");
CREATE INDEX IF NOT EXISTS "report_assignments_officer_idx" ON "report_assignments" ("assigned_officer_id","assignment_status");

CREATE TABLE IF NOT EXISTS "report_routing_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "report_id" uuid NOT NULL REFERENCES "reports"("id") ON DELETE CASCADE,
  "from_station_id" uuid REFERENCES "stations"("id"),
  "to_station_id" uuid REFERENCES "stations"("id"),
  "action" text NOT NULL,
  "reason" text NOT NULL,
  "routing_state" text NOT NULL,
  "actor_officer_id" uuid REFERENCES "officers"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
