import crypto from 'node:crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { eq, and, isNull, asc, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  areas,
  reports,
  reportCredentials,
  reportLocationsExact,
  reportMessages,
  reportStatusHistory,
  reportRoutingHistory,
} from '../../db/schema/index.js';
import {
  generatePublicReference,
  generateRecoverySecret,
  hashRecoverySecret,
  verifyRecoverySecret,
} from '../../lib/crypto.js';
import { AppError, NotFoundError, UnauthorizedError } from '../../lib/errors.js';
import { recordAuditLog } from '../../lib/audit.js';
import {
  redis,
  CITIZEN_SESSION_PREFIX,
  CITIZEN_SESSION_TTL_SECONDS,
} from '../../lib/redis.js';
import { requireCitizenSession } from '../../lib/auth-guards.js';
import { routeReport } from '../../lib/routing.js';
import { citizenStatusDescription } from '../../lib/status-transitions.js';

const createReportSchema = z.object({
  category: z.enum([
    'theft',
    'assault',
    'drugs',
    'vandalism',
    'suspicious_activity',
    'gender_based_violence',
    'other',
  ]),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  areaCode: z.string().trim().min(2).max(64),
  locationLabel: z.string().trim().max(240).optional(),
  exactLocation: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      accuracyMeters: z.number().min(0).max(10000).optional(),
      capturedAt: z.string().datetime().optional(),
    })
    .optional(),
});

const exchangeSessionSchema = z.object({
  publicReference: z.string().trim().min(5).max(32),
  recoverySecret: z.string().trim().min(10).max(64),
});

const citizenMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export async function reportRoutes(fastify: FastifyInstance) {
  // Public coarse areas list
  fastify.get('/api/v1/areas', async (_req, reply) => {
    const rows = await db
      .select({
        code: areas.code,
        name: areas.name,
        centroidLat: areas.centroidLat,
        centroidLng: areas.centroidLng,
      })
      .from(areas)
      .orderBy(asc(areas.name));

    return reply.status(200).send({ areas: rows });
  });

  // Anonymous report submission
  fastify.post('/api/v1/reports', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
  }, async (req, reply) => {
    const input = createReportSchema.parse(req.body);
    const normalizedAreaCode = input.areaCode.toUpperCase();

    const [area] = await db
      .select({ code: areas.code, stationId: areas.stationId })
      .from(areas)
      .where(eq(areas.code, normalizedAreaCode))
      .limit(1);

    const isCustomArea = normalizedAreaCode.startsWith('CUSTOM_') && Boolean(input.locationLabel?.trim());
    if (!area && !isCustomArea) {
      throw new AppError(`Unknown area code: ${input.areaCode}`, 400, 'INVALID_AREA_CODE');
    }

    const publicReference = generatePublicReference();
    const recoverySecret = generateRecoverySecret();
    const credentialHash = hashRecoverySecret(recoverySecret);

    const routing = await routeReport({
      reportId: '00000000-0000-0000-0000-000000000000',
      areaCode: area?.code ?? normalizedAreaCode,
      exactLocation: input.exactLocation,
    });

    const created = await db.transaction(async (tx) => {
      const [report] = await tx
        .insert(reports)
        .values({
          publicReference,
          category: input.category,
          description: input.description,
          areaCode: area?.code ?? normalizedAreaCode,
          locationLabel: input.locationLabel ?? null,
          stationId: routing.stationId,
          routingStatus: routing.state,
          routingReason: routing.reason,
          locationPrivacy: input.exactLocation ? 'exact' : 'area',
          administrativeDistrictId: routing.administrativeDistrictId,
          policeDistrictId: routing.districtId,
        })
        .returning({
          id: reports.id,
          publicReference: reports.publicReference,
          status: reports.status,
          areaCode: reports.areaCode,
          createdAt: reports.createdAt,
        });

      if (!report) {
        throw new Error('Failed to insert report');
      }

      await tx.insert(reportCredentials).values({
        reportId: report.id,
        credentialHash,
      });

      if (input.exactLocation) {
        const { latitude, longitude, accuracyMeters, capturedAt } = input.exactLocation;
        await tx.insert(reportLocationsExact).values({
          reportId: report.id,
          latitude,
          longitude,
          accuracyMeters: accuracyMeters ?? null,
          capturedAt: capturedAt ? new Date(capturedAt) : null,
          geog: sql`ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography`,
        });
      }

      await tx.insert(reportRoutingHistory).values({
        reportId: report.id,
        toStationId: routing.stationId,
        action: 'AUTOMATIC_ROUTING',
        reason: routing.reason,
        routingState: routing.state,
        actorOfficerId: null,
      });

      return report;
    });

    await recordAuditLog({
      actorId: 'anonymous',
      actorType: 'citizen',
      action: 'report_create',
      resourceType: 'report',
      resourceId: created.id,
      outcome: 'SUCCESS',
      metadata: {
        areaCode: created.areaCode,
        locationLabel: input.locationLabel,
        category: input.category,
        hasExactLocation: Boolean(input.exactLocation),
      },
    });

    return reply.status(201).send({
      publicReference: created.publicReference,
      recoverySecret,
      status: created.status,
      areaCode: created.areaCode,
      createdAt: created.createdAt,
      warning: 'Save your recoverySecret now. It is shown only once and cannot be recovered.',
    });
  });

  // Citizen ephemeral session exchange (publicReference + recoverySecret -> Redis token)
  fastify.post('/api/v1/reports/session', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
  }, async (req, reply) => {
    const input = exchangeSessionSchema.parse(req.body);
    const normalizedRef = input.publicReference.toUpperCase();

    const [row] = await db
      .select({
        reportId: reports.id,
        publicReference: reports.publicReference,
        credentialHash: reportCredentials.credentialHash,
      })
      .from(reports)
      .innerJoin(
        reportCredentials,
        and(
          eq(reportCredentials.reportId, reports.id),
          isNull(reportCredentials.revokedAt)
        )
      )
      .where(eq(reports.publicReference, normalizedRef))
      .limit(1);

    // Always run constant-time verification to avoid timing oracle on reference existence
    const dummyHash = '0'.repeat(64);
    const isValid = verifyRecoverySecret(
      input.recoverySecret,
      row?.credentialHash ?? dummyHash
    );

    if (!row || !isValid) {
      await recordAuditLog({
        actorId: 'anonymous',
        actorType: 'citizen',
        action: 'report_access_attempt',
        resourceType: 'report',
        resourceId: row?.reportId ?? normalizedRef,
        outcome: 'FAILURE',
      });
      throw new UnauthorizedError('Invalid public reference or recovery secret');
    }

    const sessionToken = crypto.randomBytes(32).toString('hex');
    await redis.set(
      `${CITIZEN_SESSION_PREFIX}${sessionToken}`,
      JSON.stringify({
        reportId: row.reportId,
        publicReference: row.publicReference,
      }),
      'EX',
      CITIZEN_SESSION_TTL_SECONDS
    );

    await recordAuditLog({
      actorId: 'anonymous',
      actorType: 'citizen',
      action: 'report_access_attempt',
      resourceType: 'report',
      resourceId: row.reportId,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      sessionToken,
      expiresInSeconds: CITIZEN_SESSION_TTL_SECONDS,
      publicReference: row.publicReference,
    });
  });

  // Citizen views their own report status, history, and follow-up messages
  fastify.get('/api/v1/reports/me', {
    preHandler: [requireCitizenSession],
  }, async (req, reply) => {
    const { reportId } = req.citizenSession!;

    const [report] = await db
      .select({
        publicReference: reports.publicReference,
        category: reports.category,
        description: reports.description,
        status: reports.status,
        areaCode: reports.areaCode,
        createdAt: reports.createdAt,
        updatedAt: reports.updatedAt,
      })
      .from(reports)
      .where(and(eq(reports.id, reportId), isNull(reports.deletedAt)))
      .limit(1);

    if (!report) {
      throw new NotFoundError('Report not found');
    }

    const history = await db
      .select({
        id: reportStatusHistory.id,
        oldStatus: reportStatusHistory.oldStatus,
        newStatus: reportStatusHistory.newStatus,
        reason: reportStatusHistory.reason,
        changedAt: reportStatusHistory.changedAt,
      })
      .from(reportStatusHistory)
      .where(eq(reportStatusHistory.reportId, reportId))
      .orderBy(asc(reportStatusHistory.changedAt));

    const messages = await db
      .select({
        id: reportMessages.id,
        senderType: reportMessages.senderType,
        body: reportMessages.body,
        createdAt: reportMessages.createdAt,
      })
      .from(reportMessages)
      .where(eq(reportMessages.reportId, reportId))
      .orderBy(asc(reportMessages.createdAt));

    return reply.status(200).send({
      report,
      statusHistory: history.map((entry) => ({
        id: entry.id,
        oldStatus: entry.oldStatus,
        newStatus: entry.newStatus,
        citizenDescription: citizenStatusDescription(entry.newStatus),
        reason: null,
        changedAt: entry.changedAt,
      })),
      messages,
    });
  });

  // Citizen posts a follow-up message
  fastify.post('/api/v1/reports/me/messages', {
    preHandler: [requireCitizenSession],
  }, async (req, reply) => {
    const { reportId } = req.citizenSession!;
    const input = citizenMessageSchema.parse(req.body);

    const [created] = await db
      .insert(reportMessages)
      .values({
        reportId,
        senderType: 'reporter',
        officerId: null,
        body: input.body,
      })
      .returning({
        id: reportMessages.id,
        senderType: reportMessages.senderType,
        body: reportMessages.body,
        createdAt: reportMessages.createdAt,
      });

    await recordAuditLog({
      actorId: 'anonymous',
      actorType: 'citizen',
      action: 'message_send',
      resourceType: 'report',
      resourceId: reportId,
      outcome: 'SUCCESS',
    });

    return reply.status(201).send({ message: created });
  });
}
