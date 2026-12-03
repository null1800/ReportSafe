import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import sharp from 'sharp';
import { eq, asc } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { evidence, reports } from '../../db/schema/index.js';
import { config } from '../../config/index.js';
import { requireCitizenSession, requireOfficer } from '../../lib/auth-guards.js';
import { recordAuditLog } from '../../lib/audit.js';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { putEvidence, getEvidence } from '../../lib/evidence-storage.js';
import { canonicalRole, getOfficerPermissions, officerCanViewReport } from '../../lib/rbac.js';

const ALLOWED_MIME_TYPES: Record<string, { ext: string; isImage: boolean }> = {
  'image/jpeg': { ext: 'jpg', isImage: true },
  'image/png': { ext: 'png', isImage: true },
  'image/webp': { ext: 'webp', isImage: true },
  'application/pdf': { ext: 'pdf', isImage: false },
};

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

const evidenceParamSchema = z.object({
  evidenceId: z.string().uuid(),
});

export async function evidenceRoutes(fastify: FastifyInstance) {
  // Citizen uploads evidence for their report (EXIF stripped on images)
  fastify.post('/api/v1/reports/me/evidence', {
    preHandler: [requireCitizenSession],
  }, async (req, reply) => {
    const { reportId } = req.citizenSession!;
    const file = await req.file();

    if (!file) {
      throw new AppError('No file uploaded', 400, 'MISSING_FILE');
    }

    const mimeConfig = ALLOWED_MIME_TYPES[file.mimetype];
    if (!mimeConfig) {
      throw new AppError(
        'Unsupported file type. Allowed: JPEG, PNG, WebP, PDF',
        400,
        'UNSUPPORTED_MEDIA_TYPE'
      );
    }

    const storageKey = `${reportId}/${crypto.randomUUID()}.${mimeConfig.ext}`;
    const fullPath = path.resolve(config.EVIDENCE_UPLOAD_DIR, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    // Stream into storage instead of buffering uploads in Node.js heap.
    let processingStatus: 'pending' | 'processed' | 'quarantined' | 'rejected';
    if (mimeConfig.isImage) {
      try {
        await pipeline(file.file, sharp().rotate(), createWriteStream(fullPath));
        processingStatus = 'processed';
      } catch {
        await fs.rm(fullPath, { force: true }).catch(() => undefined);
        throw new AppError('Invalid or corrupted image file', 400, 'INVALID_IMAGE');
      }
    } else {
      await pipeline(file.file, createWriteStream(fullPath));
      processingStatus = 'pending';
    }

    const stat = await fs.stat(fullPath);
    if (stat.size === 0) {
      await fs.rm(fullPath, { force: true }).catch(() => undefined);
      throw new AppError('Uploaded file is empty', 400, 'EMPTY_FILE');
    }

    const hash = crypto.createHash('sha256');
    for await (const chunk of createReadStream(fullPath)) {
      hash.update(chunk);
    }
    const sha256 = hash.digest('hex');
    await putEvidence(storageKey, fullPath, file.mimetype);

    const [created] = await (req.rlsDb ?? db)
      .insert(evidence)
      .values({
        reportId,
        storageKey,
        mimeType: file.mimetype,
        sizeBytes: stat.size,
        sha256,
        processingStatus,
      })
      .returning({
        id: evidence.id,
        mimeType: evidence.mimeType,
        sizeBytes: evidence.sizeBytes,
        sha256: evidence.sha256,
        processingStatus: evidence.processingStatus,
        createdAt: evidence.createdAt,
      });

    await recordAuditLog({
      actorId: 'anonymous',
      actorType: 'citizen',
      action: 'evidence_upload',
      resourceType: 'evidence',
      resourceId: created!.id,
      outcome: 'SUCCESS',
      metadata: { reportId, mimeType: file.mimetype, sizeBytes: stat.size, processingStatus },
    });

    return reply.status(201).send({ evidence: created });
  });

  // Officer lists evidence for a report
  fastify.get('/api/v1/officers/reports/:id/evidence', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { id } = uuidParamSchema.parse(req.params);
    const currentOfficer = req.officer!;

    const [report] = await (req.rlsDb ?? db)
      .select({ id: reports.id, stationId: reports.stationId })
      .from(reports)
      .where(eq(reports.id, id))
      .limit(1);

    if (!report) {
      throw new NotFoundError('Report not found');
    }

    const permissions = await getOfficerPermissions(currentOfficer.sub, canonicalRole(currentOfficer.role));
    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, id);
    if (!canView || !permissions.has('reports.view_evidence')) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'evidence_view',
        resourceType: 'report',
        resourceId: id,
        outcome: 'DENIED',
      });
      throw new ForbiddenError('You do not have permission to view this report evidence');
    }

    const rows = await (req.rlsDb ?? db)
      .select({
        id: evidence.id,
        mimeType: evidence.mimeType,
        sizeBytes: evidence.sizeBytes,
        sha256: evidence.sha256,
        processingStatus: evidence.processingStatus,
        createdAt: evidence.createdAt,
      })
      .from(evidence)
      .where(eq(evidence.reportId, id))
      .orderBy(asc(evidence.createdAt));

    return reply.status(200).send({ evidence: rows });
  });

  // Officer downloads an evidence file
  fastify.get('/api/v1/officers/evidence/:evidenceId/download', {
    preHandler: [requireOfficer()],
  }, async (req, reply) => {
    const { evidenceId } = evidenceParamSchema.parse(req.params);
    const currentOfficer = req.officer!;

    const [row] = await (req.rlsDb ?? db)
      .select({
        id: evidence.id,
        reportId: evidence.reportId,
        storageKey: evidence.storageKey,
        mimeType: evidence.mimeType,
        processingStatus: evidence.processingStatus,
        stationId: reports.stationId,
      })
      .from(evidence)
      .innerJoin(reports, eq(evidence.reportId, reports.id))
      .where(eq(evidence.id, evidenceId))
      .limit(1);

    if (!row) {
      throw new NotFoundError('Evidence not found');
    }

    const permissions = await getOfficerPermissions(currentOfficer.sub, canonicalRole(currentOfficer.role));
    const canView = await officerCanViewReport(currentOfficer.sub, currentOfficer.role, row.reportId);
    if (!canView || !permissions.has('reports.view_evidence')) {
      await recordAuditLog({
        actorId: currentOfficer.sub,
        actorType: 'officer',
        action: 'evidence_view',
        resourceType: 'evidence',
        resourceId: row.id,
        outcome: 'DENIED',
      });
      throw new ForbiddenError('You do not have access to evidence outside your station');
    }

    if (row.processingStatus !== 'processed') {
      throw new AppError(
        'Evidence is not available until validation completes',
        409,
        'EVIDENCE_NOT_PROCESSED'
      );
    }

    const file = await getEvidence(row.storageKey);
    if (!file) {
      throw new NotFoundError('Evidence file missing from storage');
    }

    await recordAuditLog({
      actorId: currentOfficer.sub,
      actorType: 'officer',
      action: 'evidence_view',
      resourceType: 'evidence',
      resourceId: row.id,
      outcome: 'SUCCESS',
      metadata: { reportId: row.reportId },
    });

    return reply
      .header('Content-Type', row.mimeType)
      .header('Content-Disposition', `attachment; filename="${path.basename(row.storageKey)}"`)
      .send(file);
  });
}
