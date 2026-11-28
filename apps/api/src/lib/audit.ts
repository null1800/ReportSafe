import { db } from '../db/index.js';
import { auditLogs } from '../db/schema/index.js';
import { logger } from './logger.js';

export type AuditAction =
  | 'report_create'
  | 'report_view'
  | 'report_access_attempt'
  | 'report_status_change'
  | 'report_assign'
  | 'exact_location_view'
  | 'evidence_upload'
  | 'evidence_view'
  | 'message_send'
  | 'alert_create'
  | 'alert_approve'
  | 'alert_reject'
  | 'officer_login'
  | 'officer_logout'
  | 'totp_enrolled'
  | 'totp_disabled'
  | 'invite_create'
  | 'invite_redeem';

export interface AuditEntry {
  actorId: string;
  actorType: 'officer' | 'citizen' | 'system';
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'DENIED';
  metadata?: Record<string, unknown>;
}

/**
 * Append-only audit log writer. Never throws to avoid masking primary errors,
 * but logs an error if persistence fails.
 */
export async function recordAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: entry.actorId,
      actorType: entry.actorType,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId,
      outcome: entry.outcome,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    logger.error({ err, entry }, 'Failed to write audit log');
  }
}
