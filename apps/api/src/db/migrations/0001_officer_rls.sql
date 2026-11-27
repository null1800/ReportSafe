ALTER TABLE "reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_locations_exact" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_credentials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invite_tokens" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports_station_or_privileged" ON "reports"
  FOR ALL
  USING (
    current_setting('app.current_officer_role', true) IN ('supervisor', 'admin')
    OR "station_id" = current_setting('app.current_station_id', true)::uuid
  )
  WITH CHECK (
    current_setting('app.current_officer_role', true) IN ('supervisor', 'admin')
    OR "station_id" = current_setting('app.current_station_id', true)::uuid
  );

CREATE POLICY "exact_location_supervisor_only" ON "report_locations_exact"
  FOR SELECT
  USING (current_setting('app.current_officer_role', true) IN ('supervisor', 'admin'));

CREATE POLICY "credentials_service_only" ON "report_credentials"
  FOR SELECT
  USING (current_setting('app.current_officer_role', true) IN ('supervisor', 'admin'));

CREATE POLICY "messages_station_or_privileged" ON "report_messages"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "reports" r
      WHERE r."id" = "report_messages"."report_id"
      AND (
        current_setting('app.current_officer_role', true) IN ('supervisor', 'admin')
        OR r."station_id" = current_setting('app.current_station_id', true)::uuid
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "reports" r
      WHERE r."id" = "report_messages"."report_id"
      AND (
        current_setting('app.current_officer_role', true) IN ('supervisor', 'admin')
        OR r."station_id" = current_setting('app.current_station_id', true)::uuid
      )
    )
  );

CREATE POLICY "audit_insert_all" ON "audit_logs"
  FOR INSERT WITH CHECK (true);

CREATE POLICY "audit_supervisor_read" ON "audit_logs"
  FOR SELECT
  USING (current_setting('app.current_officer_role', true) IN ('supervisor', 'admin'));

