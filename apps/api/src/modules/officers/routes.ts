import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import argon2 from 'argon2';
import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { eq, and, desc, asc, inArray } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  officers,
  reports,
  reportLocationsExact,
  reportMessages,
  reportStatusHistory,
  reportAssignments,
} from '../../db/schema/index.js';
import { signOfficerJwt, signTotpSetupToken, verifyTotpSetupToken } from '../../lib/jwt.js';
import { requireOfficer } from '../../lib/auth-guards.js';
import { recordAuditLog } from '../../lib/audit.js';
import { redis } from '../../lib/redis.js';
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../lib/errors.js';
import { canonicalRole, getOfficerPermissions, getOfficerScope, officerCanViewReport } from '../../lib/rbac.js';
import { validateStatusTransition } from '../../lib/status-transitions.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().regex(/^\d{6}$/).optional(),
});

const listReportsQuerySchema = z.object({
  status: z.enum(['new', 'in_progress', 'resolved', 'rejected']).optional(),
  category: z
    .enum(['theft', 'assault', 'drugs', 'vandalism', 'suspicious_activity', 'gender_based_violence', 'other'])
    .optional(),
  stationId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const updateStatusSchema = z.object({
  status: z.enum(['new', 'in_progress', 'resolved', 'rejected']),
  reason: z.string().trim().min(3, 'A reason is required for status changes').max(500),
});

const officerMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

export async function officerRoutes(fastify: FastifyInstance) {
  // Officer login
  fastify.post('/api/v1/officers/login', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '15 minutes',
      },
    },
  }, async (req, reply) => {
    const input = loginSchema.parse(req.body);

    const [officer] = await (req.rlsDb ?? db)
      .select({
        id: officers.id,
        name: officers.name,
        badgeNumber: officers.badgeNumber,
        email: officers.email,
        passwordHash: officers.passwordHash,
        role: officers.role,
        stationId: officers.stationId,
        active: officers.active,
        totpSecretEnc: officers.totpSecretEnc,
      })
      .from(officers)
      .where(eq(officers.email, input.email.toLowerCase()))
      .limit(1);

    if (!officer || !officer.active) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const validPassword = await argon2.verify(officer.passwordHash, input.password);
    if (!validPassword) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Enforce TOTP second factor when enrolled
    if (officer.totpSecretEnc) {
      if (!input.totpCode) {
        throw new AppError('Two-factor authentication code is required', 401, 'TOTP_REQUIRED');
      }
      const totpValid = verifySync({ secret: officer.totpSecretEnc, token: input.totpCode });
      if (!totpValid) {
        throw new UnauthorizedError('Invalid two-factor authentication code');
      }
    }

    const token = await signOfficerJwt({
      sub: officer.id,
      role: officer.role,
      stationId: officer.stationId,
      badgeNumber: officer.badgeNumber,
    });

    await recordAuditLog({
      actorId: officer.id,
      actorType: 'officer',
      action: 'officer_login',
      resourceType: 'officer',
      resourceId: officer.id,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      token,
      officer: {
        id: officer.id,
        name: officer.name,
        badgeNumber: officer.badgeNumber,
        email: officer.email,
        role: officer.role,
        stationId: officer.stationId,
      },
    });
  });

  // Revoke the current officer JWT
  fastify.post('/api/v1/officers/logout', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const ttl = Math.max(1, req.officer!.exp - Math.floor(Date.now() / 1000));
    await redis.set(`jwt:revoked:${req.officer!.jti}`, '1', 'EX', ttl);
    await recordAuditLog({
      actorId: req.officer!.sub,
      actorType: 'officer',
      action: 'officer_logout',
      resourceType: 'officer',
      resourceId: req.officer!.sub,
      outcome: 'SUCCESS',
    });
    return reply.status(200).send({ revoked: true });
  });

  // Current officer profile
  fastify.get('/api/v1/officers/me', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const [officer] = await (req.rlsDb ?? db)
      .select({
        id: officers.id,
        name: officers.name,
        badgeNumber: officers.badgeNumber,
        email: officers.email,
        role: officers.role,
        stationId: officers.stationId,
        active: officers.active,
        totpSecretEnc: officers.totpSecretEnc,
        createdAt: officers.createdAt,
      })
      .from(officers)
      .where(eq(officers.id, req.officer!.sub))
      .limit(1);

    if (!officer) {
      throw new NotFoundError('Officer not found');
    }

    return reply.status(200).send({
      officer: {
        id: officer.id,
        name: officer.name,
        badgeNumber: officer.badgeNumber,
        email: officer.email,
        role: officer.role,
        stationId: officer.stationId,
        active: officer.active,
        hasTotp: !!officer.totpSecretEnc,
        createdAt: officer.createdAt,
      },
    });
  });

  // Start 2FA authenticator enrollment
  fastify.post('/api/v1/officers/2fa/setup', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const [officer] = await (req.rlsDb ?? db)
      .select({ id: officers.id, email: officers.email })
      .from(officers)
      .where(eq(officers.id, req.officer!.sub))
      .limit(1);

    if (!officer) {
      throw new NotFoundError('Officer not found');
    }

    const secret = generateSecret();
    const otpauthUri = generateURI({
      secret,
      label: officer.email,
      issuer: 'ReportSafe',
    });

    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 256,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });

    const expiresInSeconds = 600; // 10 minutes
    try {
      await redis.set(`totp:pending:${officer.id}`, secret, 'EX', expiresInSeconds);
    } catch {
      // Redis offline / fallback supported via setupToken
    }

    const setupToken = await signTotpSetupToken(officer.id, secret, expiresInSeconds);

    return reply.status(200).send({
      secret,
      otpauthUri,
      qrCodeDataUrl,
      setupToken,
      expiresInSeconds,
    });
  });

  // Confirm and complete 2FA authenticator enrollment
  const verifyTotpSchema = z.object({
    totpCode: z.string().regex(/^\d{6}$/, 'TOTP code must be 6 digits'),
    setupToken: z.string().optional(),
  });

  fastify.post('/api/v1/officers/2fa/verify', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const input = verifyTotpSchema.parse(req.body);
    const officerId = req.officer!.sub;

    let pendingSecret: string | null = null;
    try {
      pendingSecret = await redis.get(`totp:pending:${officerId}`);
    } catch {
      // Redis unavailable
    }

    if (!pendingSecret && input.setupToken) {
      pendingSecret = await verifyTotpSetupToken(input.setupToken, officerId);
    }

    if (!pendingSecret) {
      throw new AppError('2FA enrollment session expired or invalid. Please initiate setup again.', 400, 'ENROLLMENT_EXPIRED');
    }

    const verification = verifySync({ secret: pendingSecret, token: input.totpCode });
    if (!verification?.valid) {
      throw new UnauthorizedError('Invalid verification code. Please check your authenticator app and try again.');
    }

    await (req.rlsDb ?? db)
      .update(officers)
      .set({ totpSecretEnc: pendingSecret })
      .where(eq(officers.id, officerId));

    try {
      await redis.del(`totp:pending:${officerId}`);
    } catch {
      // ignore
    }

    await recordAuditLog({
      actorId: officerId,
      actorType: 'officer',
      action: 'totp_enrolled',
      resourceType: 'officer',
      resourceId: officerId,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      success: true,
      message: 'Authenticator enrollment complete. Two-factor authentication is now enabled.',
    });
  });

  // Disable 2FA authenticator
  const disableTotpSchema = z.object({
    password: z.string().min(1, 'Password is required to disable two-factor authentication'),
    totpCode: z.string().regex(/^\d{6}$/).optional(),
  });

  fastify.post('/api/v1/officers/2fa/disable', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const input = disableTotpSchema.parse(req.body);
    const officerId = req.officer!.sub;

    const [officer] = await (req.rlsDb ?? db)
      .select({ id: officers.id, passwordHash: officers.passwordHash, totpSecretEnc: officers.totpSecretEnc })
      .from(officers)
      .where(eq(officers.id, officerId))
      .limit(1);

    if (!officer) {
      throw new NotFoundError('Officer not found');
    }

    const validPassword = await argon2.verify(officer.passwordHash, input.password);
    if (!validPassword) {
      throw new UnauthorizedError('Incorrect password. Cannot disable two-factor authentication.');
    }

    if (officer.totpSecretEnc && input.totpCode) {
      const verification = verifySync({ secret: officer.totpSecretEnc, token: input.totpCode });
      if (!verification?.valid) {
        throw new UnauthorizedError('Invalid TOTP verification code.');
      }
    }

    await (req.rlsDb ?? db)
      .update(officers)
      .set({ totpSecretEnc: null })
      .where(eq(officers.id, officerId));

    await recordAuditLog({
      actorId: officerId,
      actorType: 'officer',
      action: 'totp_disabled',
      resourceType: 'officer',
      resourceId: officerId,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      success: true,
      message: 'Two-factor authentication has been disabled.',
    });
  });

  // Station-scoped report inbox (coarse location only)
  fastify.get('/api/v1/officers/reports', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const query = listReportsQuerySchema.parse(req.query);
    const currentOfficer = req.officer!;

    const conditions = [];
    const canonical = canonicalRole(currentOfficer.role);
    if (canonical === 'INVESTIGATING_OFFICER' || canonical === 'AUDITOR') {
      if (canonical === 'AUDITOR') {
        return reply.status(200).send({ reports: [] });
      }
      // Assigned workload is returned only through active assignment joins.
      const assignedRows = await (req.rlsDb ?? db)
        .select({
          id: reports.id,
          publicReference: reports.publicReference,
          category: reports.category,
          description: reports.description,
          status: reports.status,
          areaCode: reports.areaCode,
          stationId: reports.stationId,
          createdAt: reports.createdAt,
          updatedAt: reports.updatedAt,
        })
        .from(reports)
        .innerJoin(reportAssignments, eq(reportAssignments.reportId, reports.id))
        .where(and(
          eq(reportAssignments.assignedOfficerId, currentOfficer.sub),
          eq(reportAssignments.assignmentStatus, 'active')
        ))
        .orderBy(desc(reports.createdAt))
        .limit(query.limit)
        .offset(query.offset);
      return reply.status(200).send({ reports: assignedRows });
    } else if (canonical === 'STATION_SUPERVISOR') {
      const scope = await getOfficerScope(currentOfficer.sub, canonical);
      const stationIds = scope.assignments
        .map((assignment) => assignment.stationId)
        .filter((id): id is string => Boolean(id));
      if (stationIds.length === 0) {
        return reply.status(200).send({ reports: [] });
      }
      conditions.push(inArray(reports.stationId, stationIds));
    } else if (canonical === 'DISTRICT_COMMANDER') {
      const scope = await getOfficerScope(currentOfficer.sub, canonical);
      const districtIds = scope.assignments
        .map((assignment) => assignment.policeDistrictId)
        .filter((id): id is string => Boolean(id));
      if (districtIds.length === 0) {
        return reply.status(200).send({ reports: [] });
      }
      conditions.push(inArray(reports.policeDistrictId, districtIds));
    } else if (canonical === 'SYSTEM_ADMIN') {
      return reply.status(200).send({ reports: [] });
    } else if (query.stationId) {
      conditions.push(eq(reports.stationId, query.stationId));
    }

    if (query.status) {
      conditions.push(eq(reports.status, query.status));
    }
    if (query.category) {
      conditions.push(eq(reports.category, query.category));
    }

    const rows = await (req.rlsDb ?? db)
      .select({
        id: reports.id,
        publicReference: reports.publicReference,
        category: reports.category,
        description: reports.description,
        status: reports.status,
        areaCode: reports.areaCode,
        stationId: reports.stationId,
        createdAt: reports.createdAt,
        updatedAt: reports.updatedAt,
      })
      .from(reports)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(reports.createdAt))
      .limit(query.limit)
      .offset(query.offset);

    return reply.status(200).send({ reports: rows });
  });

  // View single report (station-scoped for officers)
  fastify.get('/api/v1/officers/reports/:id', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const currentOfficer = req.officer!;

    const [report] = await (req.rlsDb ?? db)
      .select({
        id: reports.id,
        publicReference: reports.publicReference,
        category: reports.category,
        description: reports.description,
        status: reports.status,
        areaCode: reports.areaCode,
        stationId: reports.stationId,
        createdAt: reports.createdAt,
        updatedAt: reports.updatedAt,
      })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);

    if (!report) {
      throw new NotFoundError('Report not found');
    }

    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, report.id);
    if (!canView) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'report_view',
        resourceType: 'report',
        resourceId: report.id,
        outcome: 'DENIED',
        metadata: { reason: 'station_mismatch' },
      });
      throw new ForbiddenError('You do not have access to reports outside your station');
    }

    const history = await (req.rlsDb ?? db)
      .select()
      .from(reportStatusHistory)
      .where(eq(reportStatusHistory.reportId, report.id))
      .orderBy(asc(reportStatusHistory.changedAt));

    const messages = await (req.rlsDb ?? db)
      .select()
      .from(reportMessages)
      .where(eq(reportMessages.reportId, report.id))
      .orderBy(asc(reportMessages.createdAt));

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'report_view',
      resourceType: 'report',
      resourceId: report.id,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      report,
      statusHistory: history,
      messages,
    });
  });

  // Restricted exact location view (supervisor / admin only)
  fastify.get('/api/v1/officers/reports/:id/exact-location', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const currentOfficer = req.officer!;

    const permissions = await getOfficerPermissions(currentOfficer.sub, canonicalRole(currentOfficer.role));
    if (!permissions.has('reports.view_exact_location')) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'exact_location_view',
        resourceType: 'report',
        resourceId: id,
        outcome: 'DENIED',
        metadata: { role: currentOfficer.role },
      });
      throw new ForbiddenError('Exact location access requires supervisor or admin role');
    }

    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, id);
    if (!canView) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'exact_location_view',
        resourceType: 'report',
        resourceId: id,
        outcome: 'DENIED',
        metadata: { reason: 'geographical_scope_mismatch' },
      });
      throw new ForbiddenError('Report is outside your authorised organisational scope');
    }

    const [loc] = await (req.rlsDb ?? db)
      .select({
        reportId: reportLocationsExact.reportId,
        latitude: reportLocationsExact.latitude,
        longitude: reportLocationsExact.longitude,
        accuracyMeters: reportLocationsExact.accuracyMeters,
        capturedAt: reportLocationsExact.capturedAt,
        createdAt: reportLocationsExact.createdAt,
        locationLabel: reports.locationLabel,
      })
      .from(reportLocationsExact)
      .innerJoin(reports, eq(reports.id, reportLocationsExact.reportId))
      .where(eq(reportLocationsExact.reportId, id))
      .limit(1);

    if (!loc) {
      throw new NotFoundError('No exact location recorded for this report');
    }

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'exact_location_view',
      resourceType: 'report',
      resourceId: id,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({ exactLocation: loc });
  });

  // Update report status
  fastify.patch('/api/v1/officers/reports/:id/status', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const input = updateStatusSchema.parse(req.body);
    const currentOfficer = req.officer!;

    const [existing] = await (req.rlsDb ?? db)
      .select({
        id: reports.id,
        status: reports.status,
        stationId: reports.stationId,
      })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Report not found');
    }

    const permissions = await getOfficerPermissions(currentOfficer.sub, canonicalRole(currentOfficer.role));
    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, existing.id);
    if (!canView || !permissions.has('reports.update_status')) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'report_status_change',
        resourceType: 'report',
        resourceId: existing.id,
        outcome: 'DENIED',
      });
      throw new ForbiddenError('You do not have access to reports outside your station');
    }

    validateStatusTransition(existing.status, input.status, input.reason);

    const updated = await (req.rlsDb ?? db).transaction(async (tx) => {
      const [row] = await tx
        .update(reports)
        .set({
          status: input.status,
          updatedAt: new Date(),
        })
        .where(eq(reports.id, existing.id))
        .returning({
          id: reports.id,
          publicReference: reports.publicReference,
          status: reports.status,
          updatedAt: reports.updatedAt,
        });

      await tx.insert(reportStatusHistory).values({
        reportId: existing.id,
        oldStatus: existing.status,
        newStatus: input.status,
        changedBy: currentOfficer.sub,
        reason: input.reason,
      });

      return row;
    });

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'report_status_change',
      resourceType: 'report',
      resourceId: existing.id,
      outcome: 'SUCCESS',
      metadata: {
        oldStatus: existing.status,
        newStatus: input.status,
        reason: input.reason,
      },
    });

    return reply.status(200).send({ report: updated });
  });

  // Officer sends a message on a report thread
  fastify.post('/api/v1/officers/reports/:id/messages', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const input = officerMessageSchema.parse(req.body);
    const currentOfficer = req.officer!;

    const [existing] = await (req.rlsDb ?? db)
      .select({ id: reports.id, stationId: reports.stationId })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Report not found');
    }

    const permissions = await getOfficerPermissions(currentOfficer.sub, canonicalRole(currentOfficer.role));
    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, existing.id);
    if (!canView || !permissions.has('reports.send_message')) {
      throw new ForbiddenError('You do not have permission to send report messages');
    }

    const [created] = await (req.rlsDb ?? db)
      .insert(reportMessages)
      .values({
        reportId: existing.id,
        senderType: 'officer',
        officerId: currentOfficer.sub,
        body: input.body,
      })
      .returning();

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'message_send',
      resourceType: 'report',
      resourceId: existing.id,
      outcome: 'SUCCESS',
    });

    return reply.status(201).send({ message: created });
  });
}
