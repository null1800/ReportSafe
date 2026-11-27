# ReportSafe Dashboard UI: Assessment and Architecture Blueprint

## Scope

This document adapts the supplied dashboard reference to ReportSafe's officer dashboard in `apps/dashboard`. ReportSafe is an operational case-management interface for sensitive citizen reports, not a commerce dashboard. The design should support safe triage, station-scoped work, clear security state, and low-friction use on desktop and mobile.

## Current state

### What is already working well

- **Useful application shell:** `Layout` provides a fixed desktop sidebar, mobile drawer, sticky header, officer identity, station context, and sign-out. The core destinations are already grouped by function in a compact navigation.
- **Real operational overview:** `InboxPage` shows active, new, in-review, and recently resolved case counts, then offers status/category/area search, pagination, and report detail navigation.
- **Shared design foundations:** `packages/ui-tokens` is a cross-platform token source. The dashboard maps much of it into Tailwind theme variables and has reusable `PageHeader`, `MetricCard`, and `StatusChip` components.
- **Async data patterns:** Dashboard pages use TanStack Query and render loading, error, empty, and populated states. Inbox errors include retry. Mutations are used for report actions and alert workflows.
- **Privacy/security-aware capabilities:** The documented model scopes reports to stations, limits exact-location access to elevated roles, and records high-risk activity in an append-only audit trail. The shell surfaces 2FA status.

### Gaps and risks to address

- **Two parallel visual vocabularies:** CSS variables and shared tokens coexist with many inline slate/blue values and one-off hex colors. The shell, page header, inbox controls, and status chips do not always share the same colors, borders, or spacing.
- **No central dashboard landing page:** `/` redirects to `/inbox`. That is a reasonable default today, but an operations overview could help supervisors see workload and approved public notices without duplicating the inbox.
- **Polling is not configured:** The shared query client sets a 30-second `staleTime`, but inbox, map, and report detail queries do not configure periodic refresh or focus refresh. A future overview should use existing query behavior deliberately and retain old data during background refresh.
- **Metrics have a bounded data window:** Inbox summary counts are computed from a `limit: 100` report query, so they should not be presented as complete system totals unless the API provides an aggregate endpoint or pagination is accounted for.
- **RBAC needs explicit presentation:** The frontend stores officer role and uses it for display, but the server remains the authority. Navigation and action visibility should reflect role capability without implying that hidden UI is an access control.
- **Privacy must constrain widgets:** Avoid displaying reporter identity (not part of the citizen model), exact coordinates, sensitive report text, evidence previews, or unbounded cross-station totals in general dashboard cards or notifications. Coarse area summaries should be used by default.
- **Accessibility details need consistency:** The shell has labeled menu controls and focus styling, but the skip link, current-page announcement, dialog focus management, and consistent accessible names for icon-only controls should be made systematic.
- **Responsive behavior can be improved:** The inbox is a horizontally scrolling table on narrow screens. A compact card/list presentation may work better on phones while preserving the same filters and actions.

## Target architecture

### 1. Semantic token layer

Extend the existing shared token approach rather than introducing a second palette. Define dashboard CSS aliases for `surface-0` through `surface-3`, primary/secondary/muted text, border, focus, brand, and semantic status colors. Light mode is the current baseline; add an explicit dark theme only if the product needs it and verify contrast for status chips and dense tables. Brand navy/blue remains an accent for primary actions and active navigation, while neutral surfaces carry most of the page.

Components should use semantic aliases or Tailwind theme names rather than literal hex values. Keep mobile token meanings aligned with dashboard tokens in `packages/ui-tokens`.

### 2. Shell and navigation

Keep the established `Layout` and React Router structure. Refine it into clear shell regions:

- Add a skip link to a stable `<main id="dashboard-content">` target.
- Keep the desktop sidebar and mobile drawer, with grouped destinations: **Operations** (Case Inbox, Incident Map), **Public Safety** (Public Notices), and **Oversight** (Audit Trail, Security & 2FA). Render links/actions according to role capabilities returned by the trusted API, while enforcing every permission server-side.
- Keep officer name, role, station, secure-session status, and 2FA state visible without repeating station information unnecessarily.
- Derive a compact page title/section label from the current route. Keep mobile menu and close controls at comfortable touch sizes and give the drawer dialog semantics and keyboard dismissal.
- Make the profile menu keyboard accessible and dismissible; include only useful account/security actions that exist in the app.

### 3. Operations overview (incremental addition)

Add an overview route only when it can use authoritative server data. Suitable cards include **New reports awaiting triage**, **Reports in review**, **Open cases**, and **Published notices**. Scope each result to the signed-in officer's authorized station or role. Prefer an aggregate API response over counting a capped report list. Each card should link to a relevant filtered view and explain its time range/scope.

Useful supporting modules are:

- **Work queue:** a short list of the newest actionable reports, showing public reference, category, coarse area, age, and status. Do not show sensitive narrative or exact coordinates in the overview.
- **Area activity:** a lightweight chart or map summary using coarse area counts only. Clearly label the period and aggregation; never imply exact incident location.
- **Public notice status:** drafts awaiting review and recently published notices, shown only to roles allowed to manage them. Preserve the two-person approval rule in the workflow.
- **Security reminders:** a restrained 2FA setup prompt when applicable, without making security state appear equivalent to report urgency.

Do not add merchant onboarding checklists, sales graphs, revenue metrics, or generic notification feeds. Any future notifications must be authorized, useful, and avoid leaking sensitive report details.

### 4. Data lifecycle and refresh

Use TanStack Query as the single source for server state. Keep initial skeletons, visible error/retry states, and helpful empty states. For overview and inbox data, consider a modest polling interval (for example 30–60 seconds) plus focus refetch, tuned to API capacity and the operational need. Enable background polling only while the page is visible. During a refetch, retain existing content and show a small “Updating” indicator; do not flash skeletons or empty states. Do not retry authentication or authorization failures as generic network errors. A 401 should follow the established sign-in flow; transient network errors should preserve the session and offer retry.

Use server aggregate endpoints for totals and bounded event feeds. Query keys must include relevant filters and scope; mutation success should invalidate only affected report, inbox, map, alert, or audit queries. Do not put secrets or sensitive report bodies in query keys, URLs, telemetry, or browser notifications.

### 5. Reusable data components

- **MetricCard:** label, value, scope/period, optional trend only when the API supports a meaningful comparison, and a link to the matching list. Pending work can use a warning accent, but color must be paired with text and an icon.
- **StatusChip:** continue deriving labels from shared status tokens; ensure every status remains understandable without color.
- **Activity list/table:** show public reference, category, coarse area, status, and relative/absolute time. Provide a responsive card mode on small screens and a table on larger screens.
- **Trend visualization:** use a CSS bar chart only for trustworthy time-bucketed aggregates. Include text summary and accessible labels; do not chart individual locations.
- **Loading/error/empty states:** share consistent components and reserve layout space to reduce shifting. Keep errors actionable and avoid exposing raw server messages to users.

## Suggested implementation sequence

1. Inventory current routes, API response contracts, role permissions, and token usage; agree on the overview metrics the API can support accurately.
2. Add semantic CSS aliases mapped to the shared token package and migrate the shell, page header, metric cards, and status chips.
3. Add skip-link and navigation accessibility, route breadcrumbs, and responsive table/card behavior.
4. Add or extend server-side aggregate endpoints if needed; preserve station boundaries and audit rules.
5. Build the overview from existing shared components and TanStack Query, with bounded refresh and retained-data states.
6. Review authorization, privacy, keyboard use, small-screen layout, and color contrast before release.

## Ready-to-use implementation prompt

```markdown
# Task: Improve the ReportSafe Officer Dashboard UI

Work in `apps/dashboard` of this ReportSafe repository. First inspect the existing React, Vite, Tailwind, React Router, TanStack Query, shared `packages/ui-tokens`, API client, route/page components, and the security/privacy documents. Adapt the existing application; do not replace its architecture with a generic merchant dashboard.

## Product context and constraints

ReportSafe is an officer console for sensitive, anonymous citizen incident reports. Its existing destinations include Case Inbox, Incident Map, Public Notices, Audit Trail, and Security & 2FA. Preserve the existing API contracts and workflows unless a required backend change is justified. The server is authoritative for authentication, station scoping, role permissions, exact-location access, and two-person public notice approval.

Protect citizen privacy in every UI decision:
- Do not invent reporter identity fields or expose identifying information.
- Do not show exact coordinates in overview cards, activity feeds, or general maps. Use coarse area summaries unless an existing, authorized detail workflow explicitly grants access and records the required audit event.
- Do not place sensitive report descriptions, evidence, credentials, or recovery secrets into notifications, query keys, URLs, or telemetry.
- Do not present counts from a capped list as complete totals. Use an authoritative aggregate endpoint or clearly label the limited scope.
- Treat hidden navigation as presentation only; all permissions must still be checked by the API.

## Design goals

1. Consolidate the dashboard look around semantic surface, text, border, focus, brand, and status tokens mapped to `packages/ui-tokens`. Remove one-off component hex colors where practical. Keep the current ReportSafe navy/blue identity as an accent and neutral surfaces as the base. Support a dark theme only if it can be implemented and checked consistently.
2. Refine the current responsive shell (`Layout`) rather than replacing it. Add a skip-to-main link, route-aware page context, accessible mobile drawer behavior, clear active navigation, and a keyboard-accessible officer menu. Organize links into Operations, Public Safety, and Oversight groups where it fits existing routes.
3. Improve narrow-screen use of the case list with a responsive card/list layout while preserving filters, status, pagination, and report actions.
4. Add an operations overview route only when its metrics can be sourced accurately. Candidate metrics: new reports awaiting triage, reports in review, open reports, and published notices. Link each metric to its relevant filtered page. Add a short actionable case list and optional coarse-area time trend only when supported by safe aggregate API data.
5. Keep the UI operationally calm. Use warning emphasis for actionable queues, semantic status chips, readable loading/error/empty states, and restrained security reminders. Do not add sales/revenue widgets, merchant onboarding, or an unfiltered notification feed.
6. Use TanStack Query for server state. Preserve prior data during background refetch, show a small refresh indicator, and use a modest focus-aware polling interval only where appropriate. Avoid polling while hidden. Keep auth failures distinct from transient connectivity errors and preserve existing sign-in behavior.

## Implementation expectations

- Reuse or improve `MetricCard`, `StatusChip`, `PageHeader`, and shared token mappings instead of creating duplicate systems.
- Make clickable cards and table rows keyboard accessible, provide visible focus, and pair color with labels/icons.
- Keep skeleton dimensions close to their final content to limit layout shift.
- Scope query keys by filters and authorized scope. Invalidate only affected query data after mutations.
- Make any backend/API addition explicit, documented, station-scoped, and covered by existing authorization and audit patterns.
- Avoid unrelated feature changes and do not weaken the documented privacy/security model.

## Completion summary

Report changed files, the behavior added, any API dependency or limitation, and the checks run. Call out any metric that remains approximate or bounded by API pagination.
```

## Notes on acceptance

This blueprint intentionally does not require every screen to adopt identical card anatomy or introduce charts/checklists without product value. The critical checks are accurate scoped data, privacy-preserving presentation, consistent semantic tokens, accessible responsive navigation, and no misleading refresh or loading behavior.
