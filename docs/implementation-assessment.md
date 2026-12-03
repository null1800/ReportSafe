# ReportSafe implementation assessment

## Existing architecture
- Monorepo: Expo mobile app, Vite/React dashboard, Fastify API, PostgreSQL/PostGIS, Drizzle, Redis, and a shared TypeScript API client.
- Reports, credentials, exact coordinates, evidence, messages, status history, stations, areas, officers, alerts, invites, and append-only audit logs already exist.
- Officer authentication uses Argon2id passwords, signed JWTs, Redis logout revocation, optional TOTP, and PostgreSQL RLS context stamping.
- Existing officer roles are `officer`, `supervisor`, and `admin`; access is primarily station-scoped and is not based on granular permissions or multiple assignments.
- Area routing is static: reports are assigned to the station mapped by `areas.stationId`. Exact coordinates are stored in PostGIS but were not used for jurisdiction routing.
- Reports, assignments and status changes have limited existing workflows. Investigating officers are currently not differentiated from all other station officers.

## Gaps and implemented changes
- Added administrative districts, configurable organisational units/police districts, granular permissions, role-permission mappings, multiple officer assignments, station jurisdictions, area mappings, report assignments and routing history.
- Preserved existing tables and report credentials; new data is additive.
- Added server-side scope and permission resolution, jurisdiction matching with PostGIS `ST_Covers`, manual routing, supervisor assignment and active assignment checks.
- The legacy role enum values remain for migration compatibility; the six application roles are the canonical role names.
- Remaining UI work must consume role-specific routes and the shared API client. The mobile flow already preserves area/exact privacy and must not generate fallback coordinates.

## Database constraints
- Existing public references and credential hashes remain unique and separate.
- Exact coordinates remain in `report_locations_exact`.
- Forward migration `0004_rbac_routing.sql` adds organisational/RBAC/routing entities and spatial indexes.
- Assignment changes are transactional and preserve superseded assignment history.

## Demonstration data
- Seed organisations and accounts are clearly simulated.
- The seed process is repeatable and does not create fake operational reports beyond the repository's existing demonstration records.

# Final implementation report

## Architecture changes
- Added additive organisational and routing entities through `apps/api/src/db/migrations/0004_rbac_routing.sql`.
- Added schema support in `apps/api/src/db/schema/index.ts` for administrative districts, organisational units, police districts, permissions, role permissions, officer assignments, jurisdiction polygons, area mappings, report assignments and routing history.
- Added reusable RBAC helpers in `apps/api/src/lib/rbac.ts`.
- Added jurisdiction and area routing in `apps/api/src/lib/routing.ts`.
- Added organisational, jurisdiction, manual routing and supervisor assignment endpoints in `apps/api/src/modules/organisation/routes.ts`.
- Integrated routing at report submission in `apps/api/src/modules/reports/routes.ts`.
- Added assigned-report-only handling for investigating officers and server-side permission checks in `apps/api/src/modules/officers/routes.ts`.
- Updated shared API role contracts and dashboard/mobile role types.
- Updated mobile exact-location capture to require explicit incident coordinates and removed fake fallback coordinates.
- Added Expo foreground location support for user-confirmed incident GPS capture.
- Added canonical role-specific dashboard destinations and server-side report-list scope filtering.
- Added validated status transitions, citizen-safe status descriptions and status-transition unit tests.
- Added assignment and escalation controls to the report detail dashboard and matching shared API-client methods.
- Added scoped evidence access checks and sensitive evidence audit events.

## RBAC
The canonical roles and seeded permission groups are:
- `SYSTEM_ADMIN`: organisational/account/system/audit administration.
- `PROVINCIAL_COMMANDER`: province, evidence, escalation, reassignment and audit scope.
- `DISTRICT_COMMANDER`: district reports, reassignment, escalation and audit scope.
- `STATION_SUPERVISOR`: station reports, assignment, status, messaging and escalation.
- `INVESTIGATING_OFFICER`: assigned reports, status, messaging and escalation.
- `AUDITOR`: audit/export scope.

Legacy `officer`, `supervisor`, and `admin` values remain accepted for migration compatibility and map to the canonical roles.

## Geographical routing
- Exact points use active PostGIS `ST_Covers` jurisdiction matches.
- Multiple matching jurisdictions produce `PENDING_REVIEW` instead of silently choosing one.
- Area-only reports use active area-to-station mappings.
- Ambiguous or unmatched locations remain pending for an authorised manual override.
- Manual overrides retain the previous station and create a persistent routing-history record.

## Security
- Report access for investigating officers is assignment-gated.
- Exact-location access requires explicit permission.
- Assignment eligibility verifies active status and station membership.
- Unresolved reports have no fabricated station assignment.
- Existing citizen recovery credentials and exact-coordinate tables remain separated and hashed credentials are preserved.

## Verification
- Backend build: passed.
- Backend tests: 24/24 passed, including 2 real-PostgreSQL integration tests.
- Shared API-client tests: 15/15 passed.
- Dashboard typecheck: passed.
- Dashboard build: passed.
- Dashboard tests: 24/24 passed.
- Mobile typecheck: passed.
- Mobile tests: 2/2 passed.
- Final continuation backend suite: 24/24 passed.
- Final workflow backend suite: 28/28 passed.
- Dashboard suite: 24/24 passed.
- Mobile suite: 2/2 passed.
- Migration `0004_rbac_routing.sql` was applied to the running local PostgreSQL/PostGIS database.
- Development seed ran successfully and seeded the six districts, permissions, roles and repeatable simulated organisation data.

## Commands
- `npm --prefix apps/api run build`
- `npm --prefix apps/api run test`
- `npm --prefix packages/api-client run test --if-present`
- `npm --prefix apps/dashboard run typecheck`
- `npm --prefix apps/dashboard run build`
- `npm --prefix apps/dashboard run test`
- `npm --prefix apps/mobile run typecheck`
- `npm --prefix apps/mobile run test`

## Remaining work
- Complete dedicated provincial, district, station, investigating-officer and auditor dashboard views for their operational metrics.
- Add interactive map-marker selection to mobile; the mobile implementation now supports GPS permission acquisition, explicit coordinate entry and general-area selection.
- Add complete unit/integration coverage for jurisdiction overlap, manual routing, reassignment and all unauthorised access scenarios.
- Replace `Drizzle push` database setup guidance with forward-only journal migrations for the new migration.
- Complete outward evidence access UI and status-transition UI across all role workspaces.
