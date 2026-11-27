# 004. Append-Only Audit Log Architecture

## Context
ReportSafe maintains a comprehensive audit trail of all officer triage actions, status transitions, and public safety broadcast approvals. Previous iterations referenced an "immutable" audit log. However, calling an application-level log "immutable" without strict database-level privilege isolation is misleading and can be challenged during security review or by an external marker.

## Decision
1. Terminology: Refer to the audit log exclusively as **append-only**, never "immutable".
2. Database role enforcement: Revoke `UPDATE` and `DELETE` privileges from the application database role on the `audit_log` table:

```sql
-- Enforce append-only semantics at the database role level:
GRANT INSERT, SELECT ON TABLE audit_log TO reportsafe_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_log FROM reportsafe_app;
```

3. Application guarantees:
- Every status update requires a non-empty `reason` string and is recorded immediately.
- Dual-control actions (alert drafting and secondary approval) are logged with distinct actor IDs and timestamps.
- Logs cannot be altered or cleared from any officer dashboard interface or API endpoint.

## Consequences
- Positive: Honest and verifiable security posture that withstands forensic audit.
- Positive: Protection against accidental or malicious tampering even in the event of an application credential compromise.
- Trade-off: Correction of errant audit entries must be handled via supplementary corrective records rather than modifications of existing rows.
