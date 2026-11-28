import {
  pgTable,
  uuid,
  text,
  timestamp,
  pgEnum,
  bigint,
  doublePrecision,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  check,
  customType
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// PostGIS geography point custom type
export const geographyPoint = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'geography(Point, 4326)';
  },
});

// Enums
export const reportCategoryEnum = pgEnum('report_category', [
  'theft',
  'assault',
  'drugs',
  'vandalism',
  'suspicious_activity',
  'gender_based_violence',
  'other'
]);

export const reportStatusEnum = pgEnum('report_status', [
  'new',
  'in_progress',
  'resolved',
  'rejected'
]);

export const officerRoleEnum = pgEnum('officer_role', [
  'officer',
  'supervisor',
  'admin'
]);

export const evidenceStatusEnum = pgEnum('evidence_status', [
  'pending',
  'processed',
  'quarantined',
  'rejected'
]);

export const senderTypeEnum = pgEnum('sender_type', [
  'reporter',
  'officer'
]);

export const alertStatusEnum = pgEnum('alert_status', [
  'draft',
  'approved',
  'published',
  'expired',
  'cancelled',
  'rejected'
]);

export const auditActionEnum = pgEnum('audit_action', [
  'report_create',
  'report_view',
  'report_access_attempt',
  'report_status_change',
  'report_assign',
  'exact_location_view',
  'evidence_upload',
  'evidence_view',
  'message_send',
  'alert_create',
  'alert_approve',
  'alert_reject',
  'officer_login',
  'officer_logout',
  'totp_enrolled',
  'totp_disabled',
  'invite_create',
  'invite_redeem',
]);

// 1. Police Stations
export const stations = pgTable('stations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. Administrative / Neighbourhood Areas (Coarse Location)
export const areas = pgTable('areas', {
  code: text('code').primaryKey(), // e.g. 'KALINGALINGA', 'MATERO'
  name: text('name').notNull(),
  stationId: uuid('station_id').references(() => stations.id).notNull(),
  centroidLat: doublePrecision('centroid_lat'),
  centroidLng: doublePrecision('centroid_lng'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. Citizen Reports (Coarse Location Only)
export const reports = pgTable('reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  publicReference: text('public_reference').notNull().unique(),
  category: reportCategoryEnum('category').notNull(),
  description: text('description').notNull(),
  status: reportStatusEnum('status').default('new').notNull(),
  areaCode: text('area_code').references(() => areas.code).notNull(),
  stationId: uuid('station_id').references(() => stations.id).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('reports_public_reference_idx').on(table.publicReference),
  index('reports_inbox_idx').on(table.stationId, table.status, table.createdAt),
  index('reports_area_idx').on(table.areaCode),
]);

// 4. Restricted Exact Coordinates (Separated Table)
export const reportLocationsExact = pgTable('report_locations_exact', {
  reportId: uuid('report_id')
    .primaryKey()
    .references(() => reports.id, { onDelete: 'cascade' }),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  accuracyMeters: doublePrecision('accuracy_meters'),
  geog: geographyPoint('geog'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 5. Report Credentials (HMAC-SHA256 Hash of Secret)
export const reportCredentials = pgTable('report_credentials', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  credentialHash: text('credential_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
}, (table) => [
  index('report_credentials_report_idx').on(table.reportId),
]);

// 6. Evidence Metadata
export const evidence = pgTable('evidence', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
  sha256: text('sha256').notNull(),
  processingStatus: evidenceStatusEnum('processing_status').default('pending').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('evidence_report_idx').on(table.reportId),
]);

// 7. Anonymous Messages (Two-way Follow-up Thread)
export const reportMessages = pgTable('report_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  senderType: senderTypeEnum('sender_type').notNull(),
  officerId: uuid('officer_id'), // null for citizen messages
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
}, (table) => [
  index('report_messages_thread_idx').on(table.reportId, table.createdAt),
]);

// 8. Report Status History
export const reportStatusHistory = pgTable('report_status_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  oldStatus: reportStatusEnum('old_status').notNull(),
  newStatus: reportStatusEnum('new_status').notNull(),
  changedBy: uuid('changed_by').notNull(),
  reason: text('reason').notNull(),
  changedAt: timestamp('changed_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('report_status_history_report_idx').on(table.reportId),
]);

// 9. Police Officers & Roles
export const officers = pgTable('officers', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  badgeNumber: text('badge_number').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: officerRoleEnum('role').default('officer').notNull(),
  stationId: uuid('station_id').references(() => stations.id).notNull(),
  active: boolean('active').default(true).notNull(),
  totpSecretEnc: text('totp_secret_enc'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 10. Public Safety Alerts (With Dual Control Check Constraint)
export const alerts = pgTable('alerts', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  targetArea: text('target_area').references(() => areas.code).notNull(),
  status: alertStatusEnum('status').default('draft').notNull(),
  createdBy: uuid('created_by').references(() => officers.id).notNull(),
  approvedBy: uuid('approved_by').references(() => officers.id),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (table) => [
  check('dual_control_check', sql`${table.approvedBy} IS NULL OR ${table.createdBy} <> ${table.approvedBy}`),
]);

// 11. Invite Tokens (role-specific one-time login links)
export const inviteTokens = pgTable('invite_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  token: text('token').notNull().unique(),             // cryptographically random, URL-safe
  officerId: uuid('officer_id').references(() => officers.id, { onDelete: 'cascade' }).notNull(),
  createdBy: uuid('created_by').references(() => officers.id).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }), // stamped on first use
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('invite_tokens_officer_idx').on(table.officerId),
]);

// 12. Append-Only Audit Logs
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: text('actor_id').notNull(),
  actorType: text('actor_type').notNull(), // 'officer' | 'citizen' | 'system'
  action: auditActionEnum('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  outcome: text('outcome').notNull(), // 'SUCCESS' | 'FAILURE' | 'DENIED'
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index('audit_logs_resource_idx').on(table.resourceType, table.resourceId),
  index('audit_logs_actor_idx').on(table.actorId),
  index('audit_logs_created_at_idx').on(table.createdAt),
]);
