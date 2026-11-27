# Decision 003: Architectural Separation of Exact Coordinates

## Context
A critical research objective of Report Safe is preventing unwanted geographic surveillance or deanonymization through hyper-precise location metadata, while still allowing police responders to dispatch aid when explicitly permitted by the reporter.

## Decision
Separate location data into two tiers:
1. **Coarse Area**: Stored directly on `reports.area_code` (linking to administrative areas/wards with pre-computed centroids or polygons).
2. **Exact Coordinates**: Kept in an isolated table `report_locations_exact` (`report_id PK/FK`, `geog geography(Point)`), created only if the citizen explicitly consented to share exact GPS coordinates.

## Rationale
1. **Least Privilege by Design**: Standard triage officers and map aggregation endpoints only query the `reports` table and administrative areas, making accidental leakage of precise GPS pins impossible at the query layer.
2. **Role-Enforced Access**: Fetching exact coordinates requires explicit authorization checks (Supervisor or higher) and automatically emits an audit record in `audit_logs`.
3. **Absence as First-Class State**: If the citizen selected "Area Only", no record exists in `report_locations_exact`.
