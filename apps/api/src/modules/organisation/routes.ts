import { and, eq, sql } from 'drizzle-orm';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/index.js';
import {
  administrativeDistricts,
  areaStationMappings,
  officerAssignments,
  officers,
  policeDistricts,
  reportAssignments,
  reportRoutingHistory,
  reports,
  stationJurisdictions,
  stations,
} from '../../db/schema/index.js';
import { requireOfficer } from '../../lib/auth-guards.js';
import { canonicalRole, getOfficerScope } from '../../lib/rbac.js';
import { recordAuditLog } from '../../lib/audit.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';

const uuidId = z.object({ id: z.string().uuid() });

export async function organisationRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/admin/organisation', {
    preHandler: [requireOfficer(['SYSTEM_ADMIN'])],
  }, async (_req, reply) => {
    const [districts, divisions, policeDistrictRows, stationRows] = await Promise.all([
      db.select().from(administrativeDistricts).orderBy(administrativeDistricts.name),
      db.select().from(stations).where(eq(stations.active, true)).orderBy(stations.name),
      db.select().from(policeDistricts).orderBy(policeDistricts.name),
      db.select().from(stations).orderBy(stations.name),
    ]);
    return reply.send({ districts, stations: divisions, policeDistricts: policeDistrictRows, allStations: stationRows });
  });

  fastify.post('/api/v1/admin/districts', {
    preHandler: [requireOfficer(['SYSTEM_ADMIN'])],
  }, async (req, reply) => {
    const input = z.object({ name: z.string().trim().min(2), code: z.string().trim().min(2), province: z.string().default('Lusaka') }).parse(req.body);
    const [row] = await db.insert(administrativeDistricts).values(input).returning();
    if (!row) throw new ForbiddenError('Could not create administrative district');
    await recordAuditLog({ actorId: req.officer!.sub, actorType: 'officer', action: 'officer_login', resourceType: 'administrative_district', resourceId: row.id, outcome: 'SUCCESS', metadata: { code: row.code } });
    return reply.status(201).send({ district: row });
  });

  fastify.get('/api/v1/admin/jurisdictions', {
    preHandler: [requireOfficer(['SYSTEM_ADMIN'])],
  }, async (_req, reply) => {
    const rows = await db.select().from(stationJurisdictions).orderBy(stationJurisdictions.createdAt);
    return reply.send({ jurisdictions: rows });
  });

  fastify.post('/api/v1/admin/jurisdictions', {
    preHandler: [requireOfficer(['SYSTEM_ADMIN'])],
  }, async (req, reply) => {
    const input = z.object({
      stationId: z.string().uuid(),
      administrativeDistrictId: z.string().uuid().optional(),
      geoJsonPolygon: z.string().min(2),
    }).parse(req.body);
    const result = await db.execute(sql`
      INSERT INTO station_jurisdictions (station_id, administrative_district_id, boundary, simulated)
      VALUES (${input.stationId}::uuid, ${input.administrativeDistrictId ?? null}::uuid,
              ST_GeomFromGeoJSON(${input.geoJsonPolygon})::geography, true)
      RETURNING id, station_id, administrative_district_id, is_active, simulated, created_at
    `);
    const row = result.rows[0] as Record<string, unknown>;
    await recordAuditLog({ actorId: req.officer!.sub, actorType: 'officer', action: 'officer_login', resourceType: 'station_jurisdiction', resourceId: String(row.id), outcome: 'SUCCESS' });
    return reply.status(201).send({ jurisdiction: row });
  });

  fastify.post('/api/v1/admin/area-mappings', {
    preHandler: [requireOfficer(['SYSTEM_ADMIN'])],
  }, async (req, reply) => {
    const input = z.object({ areaCode: z.string().min(2), stationId: z.string().uuid() }).parse(req.body);
    const [row] = await db.insert(areaStationMappings).values({ ...input, isActive: true, simulated: true }).onConflictDoNothing().returning();
    if (!row) throw new ForbiddenError('This area mapping already exists');
    return reply.status(201).send({ mapping: row });
  });

  fastify.post('/api/v1/officers/reports/:id/assign', {
    preHandler: [requireOfficer(['STATION_SUPERVISOR', 'supervisor'])],
  }, async (req, reply) => {
    const { id } = uuidId.parse(req.params);
    const input = z.object({ officerId: z.string().uuid(), reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const scope = await getOfficerScope(req.officer!.sub, req.officer!.role);

    const [report] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!report) throw new NotFoundError('Report not found');
    if (!scope.assignments.some((assignment) => assignment.stationId && assignment.stationId === report.stationId)) {
      throw new ForbiddenError('Report is outside your station scope');
    }
    const [officer] = await db.select({ id: officers.id, active: officers.active, stationId: officers.stationId }).from(officers).where(eq(officers.id, input.officerId)).limit(1);
    if (!officer || !officer.active || officer.stationId !== report.stationId) {
      throw new ForbiddenError('Officer is inactive or not eligible for this station');
    }

    const assignment = await db.transaction(async (tx) => {
      await tx.update(reportAssignments).set({ assignmentStatus: 'superseded', completedAt: new Date() }).where(and(eq(reportAssignments.reportId, id), eq(reportAssignments.assignmentStatus, 'active')));
      const [created] = await tx.insert(reportAssignments).values({
        reportId: id,
        assignedStationId: report.stationId!,
        assignedOfficerId: officer.id,
        assignedByOfficerId: req.officer!.sub,
        assignmentType: 'SUPERVISOR_ASSIGNMENT',
        assignmentStatus: 'active',
        reason: input.reason,
      }).returning();
      await tx.update(reports).set({ status: 'in_progress', updatedAt: new Date() }).where(eq(reports.id, id));
      await tx.insert(reportRoutingHistory).values({
        reportId: id,
        toStationId: report.stationId,
        action: 'ASSIGNMENT',
        reason: input.reason,
        routingState: 'ASSIGNED',
        actorOfficerId: req.officer!.sub,
      });
      return created;
    });

    await recordAuditLog({ actorId: req.officer!.sub, actorType: 'officer', action: 'report_assign', resourceType: 'report', resourceId: id, outcome: 'SUCCESS', metadata: { assignedOfficerId: officer.id, reason: input.reason } });
    return reply.status(201).send({ assignment });
  });

  fastify.post('/api/v1/officers/reports/:id/route', {
    preHandler: [requireOfficer(['DISTRICT_COMMANDER', 'PROVINCIAL_COMMANDER', 'STATION_SUPERVISOR', 'supervisor'])],
  }, async (req, reply) => {
    const { id } = uuidId.parse(req.params);
    const input = z.object({ stationId: z.string().uuid(), reason: z.string().trim().min(3).max(500) }).parse(req.body);
    const [report] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!report) throw new NotFoundError('Report not found');

    await db.transaction(async (tx) => {
      await tx.update(reportAssignments).set({ assignmentStatus: 'superseded', completedAt: new Date() }).where(and(eq(reportAssignments.reportId, id), eq(reportAssignments.assignmentStatus, 'active')));
      await tx.update(reports).set({ stationId: input.stationId, routingStatus: 'MANUAL_ROUTING', routingReason: input.reason, updatedAt: new Date() }).where(eq(reports.id, id));
      await tx.insert(reportRoutingHistory).values({ reportId: id, fromStationId: report.stationId, toStationId: input.stationId, action: 'MANUAL_OVERRIDE', reason: input.reason, routingState: 'ROUTED', actorOfficerId: req.officer!.sub });
    });
    await recordAuditLog({ actorId: req.officer!.sub, actorType: 'officer', action: 'report_assign', resourceType: 'report', resourceId: id, outcome: 'SUCCESS', metadata: { manualRouting: true, stationId: input.stationId, reason: input.reason } });
    return reply.send({ routed: true, stationId: input.stationId });
  });

  fastify.post('/api/v1/officers/reports/:id/escalate', {
    preHandler: [requireOfficer([
      'INVESTIGATING_OFFICER',
      'STATION_SUPERVISOR',
      'DISTRICT_COMMANDER',
      'PROVINCIAL_COMMANDER',
      'officer',
      'supervisor',
    ])],
  }, async (req, reply) => {
    const { id } = uuidId.parse(req.params);
    const input = z.object({
      reason: z.string().trim().min(3).max(500),
      destination: z.enum(['station', 'district', 'province']),
      destinationUnitId: z.string().uuid().optional(),
    }).parse(req.body);
    const [report] = await db.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!report) throw new NotFoundError('Report not found');

    const canonical = canonicalRole(req.officer!.role);
    const canView = await (await import('../../lib/rbac.js')).officerCanViewReport(req.officer!.sub, req.officer!.role, id);
    if (!canView) throw new ForbiddenError('Report is outside your authorised organisational scope');

    if (canonical === 'INVESTIGATING_OFFICER' && input.destination !== 'station') {
      throw new ForbiddenError('Investigating officers may only escalate to their station supervisor');
    }
    if (canonical === 'STATION_SUPERVISOR' && input.destination === 'province') {
      throw new ForbiddenError('Station supervisors must escalate to their district commander');
    }

    await db.transaction(async (tx) => {
      await tx.update(reportAssignments)
        .set({ assignmentStatus: 'escalated', completedAt: new Date() })
        .where(and(eq(reportAssignments.reportId, id), eq(reportAssignments.assignmentStatus, 'active')));
      await tx.update(reports)
        .set({ status: 'in_progress', routingStatus: 'ESCALATED', routingReason: input.reason, updatedAt: new Date() })
        .where(eq(reports.id, id));
      await tx.insert(reportRoutingHistory).values({
        reportId: id,
        fromStationId: report.stationId,
        toStationId: input.destination === 'station' ? (input.destinationUnitId ? report.stationId : null) : null,
        action: 'ESCALATION',
        reason: input.reason,
        routingState: `ESCALATED_TO_${input.destination.toUpperCase()}`,
        actorOfficerId: req.officer!.sub,
      });
    });

    await recordAuditLog({
      actorId: req.officer!.sub,
      actorType: 'officer',
      action: 'report_assign',
      resourceType: 'report',
      resourceId: id,
      outcome: 'SUCCESS',
      metadata: { escalation: true, destination: input.destination, reason: input.reason },
    });
    return reply.status(201).send({ escalated: true, destination: input.destination });
  });
}
