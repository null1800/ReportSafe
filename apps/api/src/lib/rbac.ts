import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  officerAssignments,
  permissions,
  rolePermissions,
  stations,
  reports,
} from '../db/schema/index.js';

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  SYSTEM_ADMIN: ['officers.manage', 'officers.assign', 'stations.manage', 'districts.manage', 'system.configure', 'audit.view'],
  PROVINCIAL_COMMANDER: ['reports.view', 'reports.view_province', 'reports.view_exact_location', 'reports.view_evidence', 'reports.escalate', 'reports.reassign', 'audit.view', 'alerts.create', 'alerts.approve'],
  DISTRICT_COMMANDER: ['reports.view', 'reports.view_district', 'reports.escalate', 'reports.reassign', 'audit.view'],
  STATION_SUPERVISOR: ['reports.view', 'reports.view_station', 'reports.assign', 'reports.reassign', 'reports.escalate', 'reports.update_status', 'reports.send_message'],
  INVESTIGATING_OFFICER: ['reports.view_assigned', 'reports.update_status', 'reports.send_message', 'reports.escalate'],
  AUDITOR: ['audit.view', 'audit.export', 'reports.view_assigned'],
};

export async function getOfficerPermissions(officerId: string, role: string): Promise<Set<string>> {
  const [stored] = await db
    .select({ id: permissions.id })
    .from(permissions)
    .limit(1);

  if (!stored) return new Set(ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS[LEGACY_ROLE_MAP[role] ?? ''] ?? []);

  const rows = await db
    .select({ name: permissions.name })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.role, role));
  if (rows.length > 0) return new Set(rows.map((row) => row.name));

  return new Set(ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS[LEGACY_ROLE_MAP[role] ?? ''] ?? []);
}

export const LEGACY_ROLE_MAP: Record<string, string> = {
  officer: 'INVESTIGATING_OFFICER',
  supervisor: 'STATION_SUPERVISOR',
  admin: 'SYSTEM_ADMIN',
};

export function canonicalRole(role: string): string {
  return LEGACY_ROLE_MAP[role] ?? role;
}

export async function getOfficerScope(officerId: string, role: string) {
  const canonical = canonicalRole(role);
  const assignments = await db
    .select({
      stationId: officerAssignments.stationId,
      policeDistrictId: officerAssignments.policeDistrictId,
      administrativeDistrictId: officerAssignments.administrativeDistrictId,
    })
    .from(officerAssignments)
    .where(and(eq(officerAssignments.officerId, officerId), eq(officerAssignments.active, true)));

  return { canonicalRole: canonical, assignments };
}

export async function officerCanViewReport(officerId: string, role: string, reportId: string): Promise<boolean> {
  const canonical = canonicalRole(role);
  const [report] = await db
    .select({
      id: reports.id,
      stationId: reports.stationId,
      policeDistrictId: reports.policeDistrictId,
      administrativeDistrictId: reports.administrativeDistrictId,
    })
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);
  if (!report) return false;

  if (canonical === 'SYSTEM_ADMIN') return false;
  if (canonical === 'PROVINCIAL_COMMANDER') return true;
  if (canonical === 'AUDITOR') return false;

  const scope = await getOfficerScope(officerId, canonical);
  if (canonical === 'DISTRICT_COMMANDER') {
    return scope.assignments.some((a) => !!a.policeDistrictId && a.policeDistrictId === report.policeDistrictId);
  }
  if (canonical === 'STATION_SUPERVISOR') {
    return scope.assignments.some((a) => !!a.stationId && a.stationId === report.stationId);
  }
  if (canonical === 'INVESTIGATING_OFFICER') {
    const { reportAssignments } = await import('../db/schema/index.js');
    const { isNull } = await import('drizzle-orm');
    const [assignment] = await db
      .select({ id: reportAssignments.id })
      .from(reportAssignments)
      .where(and(
        eq(reportAssignments.reportId, reportId),
        eq(reportAssignments.assignedOfficerId, officerId),
        eq(reportAssignments.assignmentStatus, 'active')
      ))
      .limit(1);
    return !!assignment;
  }
  return false;
}
