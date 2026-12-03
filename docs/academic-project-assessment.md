# ReportSafe: Comprehensive Academic Project Assessment

**Assessment date:** 1 December 2026  
**Project:** ReportSafe, an anonymous reporting and public-safety case-management prototype for a Lusaka, Zambia case study  
**Assessment basis:** Static review of the repository's current working tree, including source code, database schema and migrations, project documentation, configuration, and tests.  
**Status:** Independent technical and academic assessment; not a penetration test, legal review, field evaluation, or production certification.

## Abstract

ReportSafe is a TypeScript monorepo for anonymous public incident reporting, officer case handling, and area-level public notices. Its principal components are an Expo/React Native mobile application, a Fastify API, a PostgreSQL/PostGIS database with Drizzle ORM, Redis-backed sessions and rate limits, a React/Vite officer dashboard, and shared API and design-token packages. The project has a coherent privacy-oriented concept: citizens submit without accounts, receive a report reference and recovery secret, may choose coarse or exact location sharing, and can communicate through a report-scoped session. The repository contains meaningful implementation in these areas, along with officer authentication, optional TOTP, evidence handling, alert approval, audit records, organizational routing, and automated tests.

The most consequential assessment finding is that the implemented authorization layers are not yet a coherent security boundary. New role-based application checks coexist with older PostgreSQL row-level-security policies and legacy role checks. For example, the application supports six canonical roles while the initial RLS migration recognizes only `supervisor` and `admin`; the RLS context is stamped with a transaction-bound connection but many route queries still use the shared pool. Some new administrative endpoints lack scope or permission checks beyond role labels, and some business workflows do not maintain consistent assignment and status history. These issues make the current prototype useful for controlled demonstration and further study, but the repository alone does not support claims that it is ready for real-world handling of sensitive reports.

This report describes the system, evaluates its implementation and evidence, ranks material findings, records limitations, and proposes a staged remediation and evaluation plan. It does not independently certify previously reported build or test results.

## 1. Introduction

### 1.1 Context and purpose

Anonymous reporting systems try to lower the cost of seeking help while limiting unnecessary collection of personal data. Such systems also create serious responsibilities: an incident narrative may identify a person indirectly; exact coordinates can expose a reporter or vulnerable community; evidence may contain sensitive or unlawful material; and inaccurate routing or delayed review can create harmful expectations. A credible evaluation must therefore consider not only interface completeness, but the whole information lifecycle: collection, storage, authorization, processing, disclosure, retention, and deletion.

ReportSafe frames itself as a Lusaka-oriented academic prototype. It combines a citizen reporting experience with an operational dashboard and API. Its stated goals include account-free submission, recovery-based follow-up, area-level location privacy, restricted exact coordinates, case routing, officer role separation, public area alerts, and an append-only audit trail.

### 1.2 Assessment objectives

This review assesses:

1. The coherence of the system architecture and the relationship between its principal components.
2. Whether implemented workflows support the project's stated functional and privacy goals.
3. Whether authentication, authorization, database controls, audit logging, and data handling are layered consistently.
4. The quality and limits of the project documentation, test evidence, deployment configuration, and academic claims.
5. The most useful next steps for a safe, reproducible academic evaluation.

### 1.3 Overall assessment

The project has a strong and relevant prototype concept and a broad amount of working application code. It demonstrates sound instincts in several places: report-scoped recovery credentials; separation of exact coordinates; explicit location choice; server-side validation; password hashing; bounded public submission; and a distinct approval actor for alerts. Its TypeScript monorepo and shared contracts also provide a practical base for continued work.

The principal weakness is implementation consistency at security boundaries. Authorization is expressed in route guards, helper functions, database RLS, and schema-level rules, but those mechanisms do not yet describe one common policy. This is a high-priority engineering gap because it affects who can read, change, route, or approve sensitive records. Project documentation also contains claims that are stronger than the inspected implementation supports, and some current user journeys and API contracts diverge. The appropriate academic conclusion is therefore **promising prototype with substantial security and workflow validation still required**, rather than operational readiness.

## 2. Method and scope

### 2.1 Review method

The assessment used repository inspection. It examined:

- The root README, package manifests, workspace configuration, Docker Compose files, environment templates, and operational scripts.
- API route modules, shared libraries, database schema, SQL migrations, and seed data.
- The mobile reporting, location, receipt, status, and alert application areas.
- Dashboard routes, pages, shared client code, and area-map features.
- The shared API client and UI-token package.
- Existing threat model, architecture decision records, implementation and dashboard assessments, demo script, and OpenAPI specification.
- Test inventory and selected test source files, plus the Git working-tree status.

The review compared design claims to the code visible in the current working tree. It did not modify application source code. The deliverable is this report.

### 2.2 Scope limitations

This was a static repository review. No runtime test suite, build, migration, deployment, live database, mobile device, browser accessibility audit, or penetration test was run as part of this assessment. The repository includes uncommitted tracked and untracked changes; this report assesses that current state and cannot attribute those changes to a particular author or commit. It does not validate the accuracy of Zambia-specific emergency service details, law, public-sector procedure, geographic boundaries, or data-protection requirements. Such verification needs appropriate primary sources and qualified local review.

Where test or build outcomes are mentioned, they are characterized as claims recorded in project documentation unless independently observed during this review. The code excerpts and configuration are evidence of implementation structure, not proof of secure runtime behavior.

## 3. System description

### 3.1 Repository and technology stack

The repository is a Node/TypeScript workspace with `apps`, `packages`, `docs`, and `scripts` directories. Its main components are:

| Component | Main technology | Principal role |
| --- | --- | --- |
| Citizen application | Expo, React Native, Expo Router | Report submission, location selection, receipt display, status lookup, alerts |
| API | Fastify, TypeScript, Zod, Drizzle | Citizen and officer endpoints, validation, workflow logic, storage integration |
| Data services | PostgreSQL/PostGIS, Redis | Relational and spatial records; session, revocation, and rate-limit state |
| Officer dashboard | React, Vite, TanStack Query, React Router, MapLibre | Case inbox, overview, report detail, map, alerts, audit, account security |
| Shared packages | TypeScript API client and UI tokens | Contract reuse and cross-application design primitives |
| Operations | Docker Compose, Caddy, PowerShell scripts | Local/deployment orchestration and database backup/restore helpers |

This is a reasonable modular prototype architecture. The separation of a citizen-facing mobile client, an API, and a staff interface is clear. Shared contracts reduce duplicated request/response definitions, although the OpenAPI document and the actual shared client and routes still need systematic contract synchronization.

### 3.2 Main data entities

The Drizzle schema includes reports, report credentials, exact-location records, evidence metadata, messages, status history, officers, stations, areas, alerts, invitation tokens, audit logs, organizational units, administrative and police districts, role permissions, officer assignments, station jurisdictions, area-to-station mappings, report assignments, and routing history.

The separation of `report_locations_exact` from the main report table is a notable privacy design choice. Reports contain a coarse `areaCode` and optional station/routing metadata, while exact coordinates have a separate report-keyed record. Credentials are represented as a hash in a separate table. These structures reduce casual mixing of the most sensitive fields, but separation alone does not guarantee access isolation: query paths, database roles, RLS, encryption, backups, and privileged operational controls must also align.

### 3.3 Citizen workflow

The mobile journey is organized as a category, details, location, review, and receipt sequence. The user can submit a narrative and select a coarse area, or explicitly choose exact coordinates. For exact coordinates, the app requests foreground location permission or accepts entered coordinates and describes them as the incident location rather than automatically treating current device location as incident location. On submission, the server generates a public reference and recovery secret and returns them once. The app displays these credentials and offers device storage through SecureStore and the platform share sheet.

For follow-up, the API exchanges the reference and recovery secret for a short-lived Redis session scoped to one report, then uses that session for status and messages. The API code uses a dummy hash for constant-time secret verification when a reference does not exist and applies a route-level submission/session rate limit. This is a useful design pattern, though availability behavior, distributed abuse controls, session invalidation, and account/device handling require runtime validation.

### 3.4 Officer workflow

Officer accounts authenticate with email and password; passwords are verified with Argon2, and TOTP is enforced when the officer has enrolled it. JWTs have an eight-hour default lifetime and are assigned a `jti` checked against Redis for logout revocation. The dashboard includes overview, inbox, report detail, area map, alerts, audit logs, login/invite login, and security pages. The API supports report listing, detail retrieval, status changes, messages, exact-location access, evidence listing/download, alert authoring and approval, audit viewing, invitation operations, routing, assignment, and escalation.

The schema and current code support a richer organizational model than the original station-only model. Six canonical roles are represented in application helpers and seed data: system administrator, provincial commander, district commander, station supervisor, investigating officer, and auditor. Legacy role values remain for migration compatibility. The role model is a useful direction, but its enforcement and route coverage are not yet complete or internally consistent.

## 4. Assessment findings

### 4.1 Functional completeness

The project has implemented a broad prototype scope: submission, status retrieval, messaging, alerts, evidence upload, officer authentication, 2FA enrollment, audit viewing, report assignment, geographic routing, and a multi-page dashboard. This breadth is a strength for demonstrating a full product concept.

Several cross-component mismatches reduce workflow reliability. The demo script describes a six-digit verification-code flow, while the inspected officer login route accepts email and password plus an optional TOTP code; no verification-code request/verify routes were found in the inspected current route registration. The OpenAPI document describes several paths and response shapes from a different contract generation; project documentation itself notes that the UI and role-specific journeys remain unfinished. The dashboard inbox's area filter is applied in the client after fetching, while the query key and server request do not include the area parameter, and the visible query behavior is therefore not a server-side area filter. The overview computes metrics from a maximum 100-report list and labels them as operational counts. This can produce incomplete totals in a larger deployment. The API returns different report-list response shapes for some roles (`{reports: []}` in some cases and paginated schemas elsewhere), a contract hazard for shared clients and UI behavior.

These are not merely polish issues. In an operational workflow, stale or incomplete queues and confusing authentication steps can lead staff to misread case coverage or users to believe a report has been accepted and routed when it has not.

### 4.2 Privacy and data minimization

The project makes several good privacy choices: no citizen registration; recovery credentials generated server-side; the recovery secret is not returned again by the API; exact coordinates are stored separately; location precision is presented as a choice; only foreground location is used in the inspected screen; and the mobile flow avoids fabricated fallback coordinates. The threat model correctly acknowledges that network-level anonymity and semantic deanonymization are not solved by this application.

Important gaps remain. The API stores the citizen's narrative and messages as ordinary database text; the threat model's description of “end-to-end encrypted” reporting is not supported by the inspected implementation. HTTPS transport may be provided by the gateway in a deployment, but transport encryption is not end-to-end encryption. No application-level encryption of report content is visible. The API returns report descriptions to authenticated officer queries, and evidence files can be downloaded by eligible roles. The repository does not define a retention schedule, deletion/erasure workflow, legal hold process, or a controlled procedure for processing especially sensitive reports. Exact-location data is not shown as encrypted at rest by application code. These issues require accurate disclosure and a defined information-governance policy before any real personal or operational data is used.

The mobile receipt screen also places the recovery secret in route parameters when the user chooses “Track status now.” Route state can be exposed through diagnostic captures, navigation state, or screenshots depending on platform behavior; a safer design would exchange credentials in memory and avoid keeping the secret in a URL-like navigation parameter. SecureStore is a reasonable optional storage mechanism, but its behavior depends on platform configuration and device security and should be described without implying protection from an unlocked or compromised device.

### 4.3 Authorization and database isolation — critical priority

The application has a newer RBAC helper and report-scope checks, but multiple material mismatches are visible:

1. **RLS still uses legacy role names.** Migration `0001_officer_rls.sql` grants station-or-privileged access based on `supervisor` and `admin`, and exact-coordinate access based on those same legacy strings. The auth guard stamps the database context with the officer's stored role, including canonical names such as `STATION_SUPERVISOR` or `PROVINCIAL_COMMANDER`. Consequently, the SQL policy does not express the new organizational scope model. A station supervisor with a canonical role will not match the old privileged-role predicate; provincial roles also have no matching RLS rule. More importantly, the application sometimes queries `req.rlsDb` and sometimes falls back to the global `db`, which uses a different pool connection from the transaction-bound RLS context. RLS behavior therefore cannot be assumed to protect those global-pool queries.
2. **Canonical roles are not consistently accepted by route guards.** The alert approval route checks only legacy `supervisor` and `admin`, despite the canonical role model. Other routes use a mixture of canonical and legacy names. The resulting permissions may deny legitimate canonical supervisors or apply different control paths to ostensibly equivalent roles.
3. **Role capability and data scope are conflated or incomplete.** `getOfficerPermissions` derives capabilities from stored role mappings but `officerCanViewReport` gives all provincial commanders unrestricted report access and denies all system administrators and auditors access to report detail. The rationale for these distinctions may be valid, but the code does not consistently verify that the officer has an active assignment for the scope implied by the role. Province/district hierarchy is not fully derived from a common policy object.
4. **Some management operations are weakly scoped.** Manual routing checks a route role list but does not visibly verify the caller's organizational scope over the report, does not validate the target station's active state, and updates assignment state and report station independently of a full assignment eligibility check. The organization administration routes use broad database access with role guards; this is a more privileged area that merits explicit permission checks and audit action types.

The security consequence is uncertainty about least privilege and reliable separation between stations and role levels. Since reports can include sensitive narratives and exact coordinates, this is the highest-priority remediation area. The correct academic description is not that an exploit has been demonstrated; it is that the implemented policy layers do not currently provide a single verifiable authorization model, and their effective behavior depends on which database handle and role spelling a route uses.

### 4.4 Authentication, sessions, and operational security

Password hashing with Argon2, signed JWTs, optional TOTP, active-account checks, and logout revocation are good foundations. However, JWT verification catches Redis errors and continues to accept the token, so revocation becomes unavailable when Redis is unavailable. That is an availability-versus-revocation policy choice, but the code comment's “fail closed” wording is inaccurate: it fails open with respect to revocation. The project should explicitly decide and document the desired behavior.

The TOTP secret is stored in a column named `totpSecretEnc`, but the inspected code writes the raw generated secret to it; no encryption/decryption layer is visible. The name therefore implies a protection not shown in implementation. Disable-2FA verifies a password but only verifies a supplied TOTP code if one is present, so a password-only disable is allowed for an enrolled account. Whether this is acceptable should be an explicit account recovery decision. Rate limits are valuable, but the global limiter uses `skipOnError: true`, and the authentication route behavior on Redis outage should be considered against the intended abuse model.

Production settings need stronger deployment discipline. `.env.example` contains development secrets and database credentials, appropriately labeled for replacement, and Compose requires some environment values. The report should not treat an example file as a live secret leak, but deployments must generate and protect unique production secrets, avoid exposing the database and Redis unnecessarily, configure TLS, set secure storage policies, and review container/user permissions. The local evidence storage directory and backup handling need explicit access controls, retention, and offsite/encrypted backup policy.

### 4.5 Auditability and accountability

The project has an audit table, event writer, event categories, protected audit views, and tests around some alert/audit flows. Logging denied access attempts and sensitive evidence or coordinate access is a strong design choice. The decision record on audit semantics correctly cautions against claiming “immutable” without database privilege isolation.

The implementation does not yet establish all guarantees displayed in project documentation or dashboard copy. Migration `0001` enables RLS and defines insert/select policies, but the repository does not include the stated `REVOKE UPDATE, DELETE, TRUNCATE` and grants for a dedicated restricted application database role. The schema's `auditLogs` table is append-only only by application convention unless privileges are restricted externally. `recordAuditLog` catches persistence failures and returns without failing the primary operation. This can be a defensible availability choice, but it means successful sensitive operations may complete without a durable audit event. Audit writing is not transactionally coupled to most business mutations. Some newer organization operations record unrelated enum actions such as `officer_login` for jurisdiction creation, which weakens event meaning and analytic integrity. The system should report and monitor audit-write failure as a security event and define which actions must fail atomically if they cannot be recorded.

### 4.6 Data integrity and workflow state

The schema captures useful status history and routing history, and assignment changes in some routes are transactional. Nevertheless, the workflow is not consistently represented as one state machine. Escalation closes active assignments and changes report status/routing fields, but the route does not create a replacement assignment to the destination. Manual routing updates `reports.stationId` and routing history but does not update `assignedStationId` or establish a new station assignment. Status changes and their history are separate operations in the route; consistency and concurrency behavior need transaction-level review. A single report can have multiple active assignments unless all mutation paths enforce a shared invariant. New status logic tests appear present, but routing, assignment, permission, and overlap cases are acknowledged as outstanding in project documentation.

The spatial router has useful fail-safe intentions: overlapping exact-coordinate jurisdictions become pending review, and unmatched areas are not silently routed. Yet `station_jurisdictions` stores effective dates, while the query uses `is_active` but does not evaluate `effective_from`/`effective_to`; `LIMIT 2` has no deterministic ordering, though the only distinction required is whether there is one or more match. The fallback area mapping is resolved after exact-coordinate matching does not find exactly one jurisdiction. This means an exact location outside every polygon can be routed by its coarse area mapping, a behavior that must be made explicit because the exact point did not establish jurisdiction. The checked-in seed creates area mappings, but no production evidence establishes verified boundaries or operational data quality. All seed jurisdictions are marked simulated, which is appropriate for a prototype and should remain clearly distinguished from authoritative geography.

### 4.7 Evidence handling

The upload path restricts advertised MIME types, imposes a 10 MB per-file limit, streams content, re-encodes images with Sharp, computes a SHA-256 digest, and restricts downloads using a permission and report-access check. These are helpful controls. The source checks the MIME type supplied by the client; content signatures and PDF sanitization or malware scanning are not visible. PDFs remain pending and are not downloadable until processed, but this assessment did not find a worker or processing pipeline that advances PDFs to a processed state. Image processing re-encodes, which is stronger than simply trusting a filename for metadata removal, though behavior should be verified on samples. Storage metadata and file writes can become inconsistent if storage succeeds and the database insert fails. Evidence deletion, retention, legal review, and quarantine operations are not evident. Uploaded files are high-risk data and should not be treated as production-ready until these lifecycle points are addressed.

### 4.8 User experience, accessibility, and dashboard analytics

The mobile application has a clear multi-step reporting flow, reusable components and tokens, explicit location choices, and a visible receipt warning. Accessibility tests cover token-level touch targets, contrast pairs, and typography; dashboard tests cover core components and map interactions. This is a sound basis for iterative usability work.

The dashboard has a useful operations shell and pages for the principal functions. However, the overview's “real-time” and district/command wording overstates data semantics: it queries one capped report page and derives metrics locally. The actual current scope can vary by role and route. The inbox applies some filters in the browser and does not request an area filter from the API in the shown query. Visual access to a control must not be the only enforcement, and the interface should avoid implying permissions that the API does not enforce. The dashboard assessment document already identifies token inconsistency, accessibly named controls, focus/dialog behavior, and mobile table usability as improvement areas. A browser-based accessibility review and screen-reader/user testing were outside this static review.

The mobile text currently reports a submission as “anonymous”; this should be qualified as “no account or contact details requested” rather than implying network anonymity. The project threat model recognizes network-level and narrative deanonymization risks, but the user-facing flow should provide a short, accurate privacy explanation before submission.

### 4.9 Documentation, reproducibility, and academic quality

The repository has unusually useful project documentation for a prototype: a threat model, four architecture decision records, API description, implementation assessment, dashboard assessment, and a scripted demonstration. It documents important rationale and limitations, and the audit decision record uses more careful language than earlier “immutable” claims.

The documentation is not yet a reliable single source of truth. The README and demo script describe flows that differ from current route code; the threat model calls the system end-to-end encrypted, while the inspected API stores content in plaintext; the audit UI asserts database privilege restrictions that are not present in repository migrations; and the implementation assessment lists test and migration results without logs or an attached reproducibility artifact. The root setup instructions include a `db:push` script alongside forward migrations, and the project assessment itself recommends replacing push-oriented setup guidance with migration-only operation. The OpenAPI document includes legacy role and endpoint contracts that need reconciliation. These contradictions should be resolved before a formal viva, dissertation appendix, or external review.

Academic rigor would improve with a concise research question, explicit requirements and threat assumptions, traceable acceptance criteria, a reproducible evaluation protocol, anonymized/synthetic test data, a risk analysis, and a limitations section. The project should distinguish prototype engineering outcomes from empirical evidence about user safety, trust, reporting rates, or public-safety effectiveness; no such field evidence is provided in the repository.

## 5. Prioritized findings

| Priority | Finding | Why it matters | Evidence in the repository |
| --- | --- | --- | --- |
| **P0 — resolve before sensitive-data use** | Authorization policy is inconsistent across canonical RBAC, legacy route guards, RLS, and database connections. | The effective data boundary may differ by route and role; least privilege cannot yet be confidently demonstrated. | `0001_officer_rls.sql` recognizes only legacy roles; auth guard stamps canonical roles and routes mix `req.rlsDb` with global `db`. |
| **P0 — resolve before sensitive-data use** | Audit claims exceed the database-enforced guarantees visible in migrations. | Sensitive state changes may succeed without a durable event; application-level append-only behavior is not equivalent to privilege-enforced append-only storage. | `recordAuditLog` swallows write errors; migration does not show restricted audit-table grants/revokes; dashboard text asserts them. |
| **P1 — resolve before operational pilot** | Dashboard metrics and filters are derived from capped/incomplete data. | Staff can see misleading workload totals or miss cases when data exceeds the fetched page. | Overview requests up to 100 records and calculates totals locally; inbox area filtering is client-side. |
| **P1 — resolve before operational pilot** | Assignment, routing, escalation, and status histories can diverge. | Cases may appear routed or escalated without a matching active assignee and consistent status record. | Organization routes update distinct records with inconsistent assignment creation/replacement behavior. |
| **P1 — resolve before operational pilot** | Documentation overstates encryption and some operational controls. | Users, evaluators, or operators may form an inaccurate view of confidentiality and readiness. | Threat model says end-to-end encryption; no content encryption is visible; demo and OpenAPI differ from current route behavior. |
| **P1 — resolve before operational pilot** | Evidence validation and lifecycle are incomplete in the visible implementation. | Malicious or unsafe uploads, stuck PDF processing, orphaned objects, and indefinite retention are possible concerns. | MIME type is client-supplied; no signature scan, malware scan, or completed PDF-processing worker is visible. |
| **P2 — improve for evaluation quality** | Contract, test, and migration evidence is fragmented. | Reproduction and external assessment are harder; confidence depends on undocumented local state. | Multiple lockfiles, inconsistent API specs, unverified test claims, and `db:push` alongside migration instructions. |
| **P2 — improve for evaluation quality** | Usability and accessibility outcomes are not validated with representative users. | A form can be technically complete yet difficult or unsafe to use under stress or on assistive technology. | Existing automated tests are mostly unit/component tests; no usability or assistive-tech evaluation evidence is included. |

## 6. Strengths and contributions

The project has several contributions worth preserving:

1. **A coherent problem framing.** Anonymous submission, two-way follow-up, area notices, and case operations are combined into one inspectable prototype.
2. **Privacy-aware data design.** Coarse and exact locations are modeled separately; a citizen is not required to create an account; and recovery credentials are distinct from the public reference.
3. **Useful secret design.** HMAC-SHA-256 with a server pepper is appropriate in principle for high-entropy, machine-generated recovery secrets, provided entropy generation and secret management remain sound.
4. **Full-stack type reuse.** Shared TypeScript packages can reduce contract drift and make changes easier to trace across the mobile app and dashboard.
5. **Operational workflow thinking.** Status reasons, assignment history, routing history, alert dual control, and evidence-access audit events show attention to accountability beyond basic CRUD.
6. **Prototype transparency.** Documentation discusses simulated data and known limitations, and the threat model recognizes threats the software cannot solve.
7. **Test foundations.** The repository includes API contract, crypto, JWT, TOTP, status transition, map, UI-token, and selected integration tests. This is a useful foundation for the more security-focused tests still needed.

## 7. Recommendations and implementation roadmap

### Phase 0: Correct claims and freeze the evaluation baseline

- Choose and label the exact commit or working-tree snapshot used for assessment; record runtime versions and dependency installation method.
- Correct “end-to-end encrypted” wording unless a genuine client-side encryption protocol is implemented and evaluated. Use precise terms for TLS, database encryption, and access control.
- Remove or qualify dashboard claims about database-enforced audit immutability/append-only permissions unless the deployment role configuration can be shown and verified.
- Align the demo script, OpenAPI specification, README, and current authentication/session routes. Mark simulated login values and test accounts as non-production.
- Use synthetic data only during this phase and do not load real reports or exact locations.

### Phase 1: Establish one authorization model

- Define a permission-and-scope matrix for every role, resource, action, and organizational level. Include explicit rules for unresolved, unassigned, deleted, and cross-jurisdiction reports.
- Make a central authorization service authoritative for route guards and record-level scope. Keep role labels separate from scope assignments and capability grants.
- Ensure every database query requiring RLS runs on the request-bound transaction connection. Remove ambiguous global-pool fallback for protected records or document and enforce an alternative database policy.
- Rewrite RLS policies to reflect the canonical roles and assignment model, and add automated migrations/tests for policies that fail closed when context is absent.
- Restrict admin operations to explicit management permissions, validate target entities and organizational boundaries, and audit both successful and denied actions.
- Add integration tests for each role/action/scope combination, including direct API calls that bypass the dashboard, with a real database configured using the intended least-privilege role.

### Phase 2: Make sensitive workflows consistent and auditable

- Express assignment, routing, escalation, and status transition as transactional domain operations with invariant checks. Require every active assignment to reference an eligible active station/officer and ensure a routed case has coherent routing history.
- Use database constraints or transaction-level checks to prevent multiple active assignments where that is the intended rule.
- Couple critical audit writes to state mutations, or use a durable outbox pattern. Emit metrics and alerts on audit persistence failures.
- Add distinct audit action types for organizational configuration, manual routing, escalation, exact-location access, evidence review, and alert decisions.
- Decide explicitly whether authentication and sensitive reads should fail closed when Redis or audit storage is unavailable. Document and test outage behavior.
- Encrypt TOTP secrets with a managed key, or use an accurately named design backed by a documented encryption boundary. Require an enrolled second factor or a controlled recovery ceremony when disabling 2FA.

### Phase 3: Protect evidence, location, and report content

- Verify uploads using content signatures, resource limits, isolated processing, malware scanning, and a defined quarantine path. Define when PDFs can transition from pending to processed.
- Make file/object writes and evidence metadata durable and recoverable if either side fails. Add authorized deletion and retention operations.
- Define a retention schedule for narratives, messages, exact locations, credentials, audit records, and evidence. Include backup retention and purge verification.
- Decide whether sensitive fields need field-level encryption and key separation. Document lawful and operational access requirements before implementing encryption that would prevent necessary dispatch or review.
- Replace credentials in route parameters with an in-memory session exchange; avoid logging references, secrets, narratives, and coordinates in analytics or error logs.
- Make privacy language specific: explain what the service does and does not collect, the network metadata it cannot hide, and whether the report text is encrypted at rest or visible to authorized staff.

### Phase 4: Improve data correctness and operational interface

- Provide aggregate API endpoints with explicit scope, time window, and completeness semantics; avoid calculating system totals from a capped report list.
- Support server-side area and search filters and include every filter in query keys. Use one stable response envelope across all roles.
- Reconcile the shared client, API route schemas, and OpenAPI specification in CI. Generate one from the other or validate their compatibility automatically.
- Make role-specific dashboards and action visibility match server capabilities while keeping the server authoritative.
- Add source and freshness labels to analytics. Do not call the dashboard “real-time” unless the system defines and meets a refresh/latency target.
- Evaluate mobile usability on low-bandwidth devices, small screens, assistive technology, and interrupted submission. Ensure offline drafts do not persist secrets or imply submission success.

### Phase 5: Reproducible evaluation

- Create a clean, scripted environment with pinned dependencies, migrations, deterministic synthetic seed data, and explicit teardown.
- Build a requirements-to-test traceability table and publish test command output for API, shared client, dashboard, mobile, database policies, and migration upgrade paths.
- Add threat-driven tests for authorization bypass, IDOR, race conditions, audit failure, Redis outage, token revocation, file type spoofing, oversized input, and geospatial boundary overlap.
- Conduct a documented privacy review and independent security assessment before any real-world pilot.
- If evaluating user experience, use an approved study protocol, informed consent, non-sensitive tasks, and a clear process for handling participant feedback. Do not infer public-safety impact from prototype demonstrations.

## 8. Proposed evaluation questions

The current repository does not establish empirical outcomes. The following questions could support a future academic evaluation:

1. **Authorization correctness:** Do API and database controls permit exactly the documented role/resource/scope combinations under both normal and failure conditions?
2. **Privacy behavior:** Does the system avoid collecting or disclosing location and identity data beyond what each user explicitly selected and each officer is authorized to view?
3. **Workflow integrity:** Do routing, assignment, escalation, and status operations preserve auditable, transactionally consistent case state under concurrent requests?
4. **Usability:** Can representative users complete reporting, preserve recovery credentials, and understand the location/privacy choices without assistance across target devices and network conditions?
5. **Operational reliability:** How does the prototype behave during database, Redis, storage, network, and notification-provider outages, and how clearly are failures communicated?

These questions require measurement plans and evidence; the repository currently provides an implementation base rather than answers.

## 9. Conclusion

ReportSafe is a substantial and thoughtfully scoped academic prototype. It combines anonymous reporting, citizen follow-up, geospatial routing, evidence, staff case management, and public notices in a coherent multi-application architecture. The strongest design elements are the report-scoped recovery flow, explicit coarse-versus-exact location choice, separate coordinate storage, shared contracts, and attention to audit and dual-control workflows.

The main limitation is not lack of features but the need to make security and workflow rules consistent across application routes, database RLS, transaction handling, and operational claims. The legacy/new role mismatch, mixed database query paths, incomplete scope checks in management routes, and unverified audit guarantees should be treated as release-blocking for any use with sensitive real reports. Content encryption, evidence lifecycle, retention, and reproducibility also need clear decisions and evidence. After these items are addressed and tested against a documented threat and permission model, the project will be in a much stronger position for an academic demonstration or controlled usability study.

## Appendix A. Selected repository evidence

- `apps/api/src/app.ts` — Fastify composition, security headers, CORS, rate limits, multipart support, and route registration.
- `apps/api/src/config/index.ts` — environment schema and minimum secret constraints.
- `apps/api/src/db/schema/index.ts` — report, coordinate, credential, evidence, messaging, alert, RBAC, assignment, and routing entities.
- `apps/api/src/db/migrations/0001_officer_rls.sql` — initial RLS policies using legacy role values.
- `apps/api/src/db/migrations/0004_rbac_routing.sql` — additive organizational, permission, jurisdiction, assignment, and routing schema.
- `apps/api/src/lib/auth-guards.ts` and `apps/api/src/lib/jwt.ts` — officer authentication, request context stamping, JWT checks, and Redis revocation behavior.
- `apps/api/src/lib/rbac.ts` and `apps/api/src/lib/routing.ts` — canonical role mapping, report visibility, scope, and jurisdiction resolution.
- `apps/api/src/modules/reports/routes.ts` — anonymous submission, recovery-secret exchange, citizen sessions, status, and messaging.
- `apps/api/src/modules/evidence/routes.ts` — upload processing, storage, metadata, authorization, and download.
- `apps/api/src/modules/organisation/routes.ts` — administrative and report assignment/routing/escalation operations.
- `apps/dashboard/src/pages/OverviewPage.tsx` and `InboxPage.tsx` — local metric derivation and report filtering behavior.
- `apps/mobile/app/report/location.tsx`, `review.tsx`, and `receipt.tsx` — location consent, submission, and recovery-secret presentation.
- `docs/threat-model.md`, `docs/decisions/`, `docs/implementation-assessment.md`, `docs/dashboard-ui-assessment.md`, `docs/demo-script.md`, and `docs/openapi.yaml` — design intent and project claims compared during review.

## Appendix B. Interpretation guide

- **Implemented** means a corresponding code path or schema element was visible in this static inspection; it does not mean it was exercised successfully.
- **Documented** means a repository document states the behavior or test result; it does not mean this review independently verified it.
- **Gap** means the inspected repository did not establish the claimed property or the implementation paths were inconsistent. It does not by itself prove a successful attack.
- **Priority** reflects the likely importance of a finding before handling sensitive data, not an externally certified risk rating.
