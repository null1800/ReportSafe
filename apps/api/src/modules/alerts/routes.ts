import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { eq, and, or, isNull, gt, desc } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { alerts, areas } from '../../db/schema/index.js';
import { requireOfficer } from '../../lib/auth-guards.js';
import { recordAuditLog } from '../../lib/audit.js';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { dispatchNotification } from '../../lib/notifications.js';

const createAlertSchema = z.object({
  title: z.string().trim().min(5).max(160),
  message: z.string().trim().min(10).max(2000),
  targetArea: z.string().trim().min(2).max(64),
  expiresAt: z.string().datetime().optional(),
});

const listPublicAlertsQuerySchema = z.object({
  areaCode: z.string().trim().optional(),
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

export async function alertRoutes(fastify: FastifyInstance) {
  // Public active safety alerts
  fastify.get('/api/v1/alerts', async (req, reply) => {
    const query = listPublicAlertsQuerySchema.parse(req.query);
    const now = new Date();

    const conditions = [
      eq(alerts.status, 'published'),
      isNull(alerts.deletedAt),
      or(isNull(alerts.expiresAt), gt(alerts.expiresAt, now)),
    ];

    if (query.areaCode) {
      conditions.push(eq(alerts.targetArea, query.areaCode.toUpperCase()));
    }

    const rows = await (req.rlsDb ?? db)
      .select({
        id: alerts.id,
        title: alerts.title,
        message: alerts.message,
        targetArea: alerts.targetArea,
        expiresAt: alerts.expiresAt,
        createdAt: alerts.createdAt,
      })
      .from(alerts)
      .where(and(...conditions))
      .orderBy(desc(alerts.createdAt));

    return reply.status(200).send({ alerts: rows });
  });

  // Officers list all alerts (including drafts)
  fastify.get('/api/v1/officers/alerts', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const conditions = [isNull(alerts.deletedAt)];
    const rows = await (req.rlsDb ?? db)
      .select()
      .from(alerts)
      .where(and(...conditions))
      .orderBy(desc(alerts.createdAt));

    return reply.status(200).send({ alerts: rows });
  });

  // Officer creates a draft alert
  fastify.post('/api/v1/officers/alerts', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const input = createAlertSchema.parse(req.body);
    const currentOfficer = req.officer!;
    const normalizedArea = input.targetArea.toUpperCase();

    const [area] = await (req.rlsDb ?? db)
      .select({ code: areas.code })
      .from(areas)
      .where(eq(areas.code, normalizedArea))
      .limit(1);

    if (!area) {
      throw new AppError(`Unknown target area: ${input.targetArea}`, 400, 'INVALID_AREA_CODE');
    }

    const [created] = await (req.rlsDb ?? db)
      .insert(alerts)
      .values({
        title: input.title,
        message: input.message,
        targetArea: area.code,
        status: 'draft',
        createdBy: currentOfficer.sub,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      })
      .returning();

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'alert_create',
      resourceType: 'alert',
      resourceId: created!.id,
      outcome: 'SUCCESS',
      metadata: { targetArea: area.code },
    });

    return reply.status(201).send({ alert: created });
  });

  // Supervisor or Admin approves & publishes a draft alert (Dual Control: createdBy != approvedBy)
  fastify.post('/api/v1/officers/alerts/:id/approve', {
    preHandler: [requireOfficer(['supervisor', 'admin'])],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const currentOfficer = req.officer!;

    const [existing] = await (req.rlsDb ?? db)
      .select()
      .from(alerts)
      .where(eq(alerts.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Alert not found');
    }

    if (existing.status !== 'draft') {
      throw new AppError(`Alert is already ${existing.status}`, 409, 'INVALID_ALERT_STATE');
    }

    if (existing.createdBy === currentOfficer.sub) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'alert_approve',
        resourceType: 'alert',
        resourceId: existing.id,
        outcome: 'DENIED',
        metadata: { reason: 'dual_control_violation' },
      });
      throw new ForbiddenError('Dual control violation: creator cannot approve their own alert');
    }

    const [updated] = await (req.rlsDb ?? db)
      .update(alerts)
      .set({
        status: 'published',
        approvedBy: currentOfficer.sub,
      })
      .where(and(eq(alerts.id, existing.id), eq(alerts.status, 'draft')))
      .returning();
    if (!updated) throw new AppError('Alert is no longer a draft', 409, 'INVALID_ALERT_STATE');

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'alert_approve',
      resourceType: 'alert',
      resourceId: existing.id,
      outcome: 'SUCCESS',
    });

    await dispatchNotification({
      type: 'alert_published',
      resourceId: updated.id,
      title: updated.title,
      message: updated.message,
      targetArea: updated.targetArea,
      expiresAt: updated.expiresAt?.toISOString(),
      createdAt: updated.createdAt.toISOString(),
    });

    return reply.status(200).send({ alert: updated });
  });

  // Supervisor or Admin rejects a draft; rejection does not invoke approval dual control.
  fastify.post('/api/v1/officers/alerts/:id/reject', {
    preHandler: [requireOfficer(['supervisor', 'admin'])],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const actor = req.officer!;

    const [existing] = await (req.rlsDb ?? db)
      .select({ id: alerts.id, status: alerts.status, targetArea: alerts.targetArea, createdBy: alerts.createdBy })
      .from(alerts)
      .where(eq(alerts.id, id))
      .limit(1);

    if (!existing) throw new NotFoundError('Alert not found');
    if (existing.status !== 'draft') {
      throw new AppError(`Alert is already ${existing.status}`, 409, 'INVALID_ALERT_STATE');
    }

    if (actor.role === 'supervisor') {
      const [area] = await (req.rlsDb ?? db).select({ stationId: areas.stationId }).from(areas)
        .where(eq(areas.code, existing.targetArea)).limit(1);
      if (!area || area.stationId !== actor.stationId) {
        throw new ForbiddenError('You may only reject alerts for your own station');
      }
    }

    const [updated] = await (req.rlsDb ?? db).update(alerts).set({ status: 'rejected' })
      .where(and(eq(alerts.id, existing.id), eq(alerts.status, 'draft'))).returning();
    if (!updated) throw new AppError('Alert is no longer a draft', 409, 'INVALID_ALERT_STATE');

    await recordAuditLog({
      actorId: actor.sub, actorType: 'officer', action: 'alert_reject',
      resourceType: 'alert', resourceId: existing.id, outcome: 'SUCCESS',
    });
    return reply.status(200).send({ alert: updated });
  });
}
