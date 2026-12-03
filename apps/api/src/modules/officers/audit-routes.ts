import { FastifyInstance } from 'fastify';
import { and, desc, eq, gte, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { alerts, areas, auditActionEnum, auditLogs, reports } from '../../db/schema/index.js';
import { requireOfficer } from '../../lib/auth-guards.js';
import { canonicalRole } from '../../lib/rbac.js';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
  action: z.enum(auditActionEnum.enumValues).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

function scrubMetadata(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrubMetadata);
  if (value === null) return {};
  if (typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !/(secret|credential|password|token|latitude|longitude|coordinates?|\blat\b|\blng\b)/i.test(key))
    .map(([key, child]) => [key, scrubMetadata(child)]));
}

export async function auditRoutes(fastify: FastifyInstance) {
  fastify.get('/api/v1/officers/audit-logs', {
    preHandler: [requireOfficer(['AUDITOR', 'SYSTEM_ADMIN', 'PROVINCIAL_COMMANDER', 'DISTRICT_COMMANDER', 'STATION_SUPERVISOR', 'supervisor', 'admin'])],
  }, async (req, reply) => {
    const query = querySchema.parse(req.query);
    const actor = req.officer!;
    const filters = [];
    if (query.action) filters.push(eq(auditLogs.action, query.action));
    if (query.from) filters.push(gte(auditLogs.createdAt, new Date(query.from)));
    if (query.to) filters.push(lte(auditLogs.createdAt, new Date(query.to)));

    // The audit schema has no station column. Resolve resource ownership for
    // supported resources. Unknown resource types stay excluded for station users.
    const canonicalRoleName = canonicalRole(actor.role);
    if (canonicalRoleName !== 'SYSTEM_ADMIN' && canonicalRoleName !== 'AUDITOR' && canonicalRoleName !== 'PROVINCIAL_COMMANDER') {
      const stationScope = or(
        and(eq(auditLogs.resourceType, 'report'), sql`${reports.id}::text = ${auditLogs.resourceId}`, eq(reports.stationId, actor.stationId)),
        and(eq(auditLogs.resourceType, 'alert'), sql`${alerts.id}::text = ${auditLogs.resourceId}`, eq(areas.stationId, actor.stationId)),
      );
      filters.push(stationScope!);
    }
    const where = filters.length ? and(...filters) : undefined;
    const [countRow] = await (req.rlsDb ?? db).select({ total: sql<number>`count(distinct ${auditLogs.id})::int` })
      .from(auditLogs)
    .leftJoin(reports, and(eq(auditLogs.resourceType, 'report'), sql`${reports.id}::text = ${auditLogs.resourceId}`))
    .leftJoin(alerts, and(eq(auditLogs.resourceType, 'alert'), sql`${alerts.id}::text = ${auditLogs.resourceId}`))
      .leftJoin(areas, eq(areas.code, alerts.targetArea))
      .where(where);
    const rows = await (req.rlsDb ?? db).select({
      id: auditLogs.id, actorId: auditLogs.actorId, actorType: auditLogs.actorType,
      action: auditLogs.action, resourceType: auditLogs.resourceType, resourceId: auditLogs.resourceId,
      outcome: auditLogs.outcome, metadata: auditLogs.metadata, createdAt: auditLogs.createdAt,
    }).from(auditLogs)
      .leftJoin(reports, and(eq(auditLogs.resourceType, 'report'), sql`${reports.id}::text = ${auditLogs.resourceId}`))
      .leftJoin(alerts, and(eq(auditLogs.resourceType, 'alert'), sql`${alerts.id}::text = ${auditLogs.resourceId}`))
      .leftJoin(areas, eq(areas.code, alerts.targetArea))
      .where(where).orderBy(desc(auditLogs.createdAt)).limit(query.limit).offset(query.offset);
    return reply.status(200).send({ logs: rows.map((row) => ({ ...row, metadata: scrubMetadata(row.metadata) })), total: Number(countRow?.total ?? 0) });
  });
}
