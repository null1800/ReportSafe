import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import crypto from 'node:crypto';
import { eq, and, gt } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { officers, inviteTokens } from '../../db/schema/index.js';
import { signOfficerJwt } from '../../lib/jwt.js';
import { requireOfficer } from '../../lib/auth-guards.js';
import { recordAuditLog } from '../../lib/audit.js';
import { NotFoundError, UnauthorizedError, ForbiddenError } from '../../lib/errors.js';
import { dispatchNotification } from '../../lib/notifications.js';

// ─── Schemas ───────────────────────────────────────────────────────────────

const generateInviteSchema = z.object({
  officerId: z.string().uuid('Must be a valid officer UUID'),
  expiresInHours: z.coerce.number().int().min(1).max(168).default(72), // 1 h – 7 days
});

const redeemInviteSchema = z.object({
  token: z.string().min(32),
  password: z.string().min(1),
});

// ─── Token generation helper ────────────────────────────────────────────────

function generateSecureToken(): string {
  // 32 bytes → 43 chars base64url (URL-safe, no padding)
  return crypto.randomBytes(32).toString('base64url');
}

// ─── Routes ─────────────────────────────────────────────────────────────────

export async function inviteRoutes(fastify: FastifyInstance) {

  /**
   * POST /api/v1/invites
   * Generate a unique invite link for a specific officer.
   * Only supervisors and admins may call this.
   */
  fastify.post('/api/v1/invites', {
    preHandler: [requireOfficer(['supervisor', 'admin'])],
    config: {
      rateLimit: { max: 20, timeWindow: '1 hour' },
    },
  }, async (req, reply) => {
    const input = generateInviteSchema.parse(req.body);
    const actor = req.officer!;

    // Confirm the target officer exists and is active
    const [target] = await db
      .select({
        id: officers.id,
        name: officers.name,
        role: officers.role,
        stationId: officers.stationId,
        active: officers.active,
      })
      .from(officers)
      .where(eq(officers.id, input.officerId))
      .limit(1);

    if (!target || !target.active) {
      throw new NotFoundError('Target officer not found or inactive');
    }

    // Supervisors may only invite officers in their own station
    if (actor.role === 'supervisor' && target.stationId !== actor.stationId) {
      throw new ForbiddenError('Supervisors may only generate invite links for their own station');
    }

    const token = generateSecureToken();
    const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);

    const insertedRows = await db
      .insert(inviteTokens)
      .values({
        token,
        officerId: target.id,
        createdBy: actor.sub,
        expiresAt,
      })
      .returning();

    const invite = insertedRows[0];
    if (!invite) {
      throw new Error('Failed to create invite token');
    }

    await recordAuditLog({
      actorId: actor.sub,
      actorType: 'officer',
      action: 'report_create', // closest existing action; extend enum later
      resourceType: 'invite_token',
      resourceId: invite.id,
      outcome: 'SUCCESS',
      metadata: {
        targetOfficerId: target.id,
        targetRole: target.role,
        expiresAt: expiresAt.toISOString(),
      },
    });

    // Return the full URL the recipient should use
    const inviteUrl = `${req.protocol}://${req.hostname}/invite/${token}`;

    await dispatchNotification({
      type: 'invite_created',
      resourceId: invite.id,
      inviteUrl,
      expiresAt: expiresAt.toISOString(),
      createdAt: invite.createdAt.toISOString(),
    });

    return reply.status(201).send({
      inviteUrl,
      token,
      expiresAt: expiresAt.toISOString(),
      officer: {
        id: target.id,
        name: target.name,
        role: target.role,
      },
    });
  });

  /**
   * GET /api/v1/invites/:token/validate
   * Lightweight check: is this token still valid?  Returns officer role so the
   * frontend can render the right UI without exposing any credentials yet.
   */
  fastify.get('/api/v1/invites/:token/validate', {
    config: {
      rateLimit: { max: 30, timeWindow: '5 minutes' },
    },
  }, async (req, reply) => {
    const { token } = z.object({ token: z.string() }).parse(req.params);

    const [invite] = await db
      .select({
        id: inviteTokens.id,
        officerId: inviteTokens.officerId,
        expiresAt: inviteTokens.expiresAt,
        usedAt: inviteTokens.usedAt,
        revokedAt: inviteTokens.revokedAt,
      })
      .from(inviteTokens)
      .where(and(
        eq(inviteTokens.token, token),
        gt(inviteTokens.expiresAt, new Date()),
      ))
      .limit(1);

    if (!invite || invite.revokedAt) {
      throw new UnauthorizedError('Invite link is invalid, expired, or has been revoked');
    }

    // Fetch just enough officer info to personalise the login page
    const [officer] = await db
      .select({
        id: officers.id,
        name: officers.name,
        role: officers.role,
        stationId: officers.stationId,
      })
      .from(officers)
      .where(eq(officers.id, invite.officerId))
      .limit(1);

    if (!officer) {
      throw new NotFoundError('Officer associated with this invite no longer exists');
    }

    return reply.status(200).send({
      valid: true,
      alreadyUsed: !!invite.usedAt,
      officer: {
        name: officer.name,
        role: officer.role,
        // Do NOT expose email or station details here
      },
    });
  });

  /**
   * POST /api/v1/invites/:token/redeem
   * Exchange the invite token + password for a session JWT.
   * This replaces the exposed role-selector login.
   */
  fastify.post('/api/v1/invites/:token/redeem', {
    config: {
      rateLimit: { max: 10, timeWindow: '15 minutes' },
    },
  }, async (req, reply) => {
    const { token } = z.object({ token: z.string() }).parse(req.params);
    const input = redeemInviteSchema.parse({ ...(req.body as Record<string, unknown>), token });

    // Find a non-expired, non-revoked invite
    const [invite] = await db
      .select()
      .from(inviteTokens)
      .where(and(
        eq(inviteTokens.token, token),
        gt(inviteTokens.expiresAt, new Date()),
      ))
      .limit(1);

    if (!invite || invite.revokedAt) {
      throw new UnauthorizedError('Invite link is invalid, expired, or has been revoked');
    }

    // Fetch officer and verify password
    const argon2 = await import('argon2');
    const [officer] = await db
      .select()
      .from(officers)
      .where(and(
        eq(officers.id, invite.officerId),
        eq(officers.active, true),
      ))
      .limit(1);

    if (!officer) {
      throw new UnauthorizedError('Officer account not found or inactive');
    }

    const validPassword = await argon2.verify(officer.passwordHash, input.password);
    if (!validPassword) {
      await recordAuditLog({
        actorId: officer.id,
        actorType: 'officer',
        action: 'report_access_attempt',
        resourceType: 'invite_token',
        resourceId: invite.id,
        outcome: 'FAILURE',
        metadata: { reason: 'bad_password' },
      });
      throw new UnauthorizedError('Invalid password');
    }

    // Mark the token as used (but keep it — single-use from now on)
    if (!invite.usedAt) {
      await db
        .update(inviteTokens)
        .set({ usedAt: new Date() })
        .where(eq(inviteTokens.id, invite.id));
    }

    const jwtToken = await signOfficerJwt({
      sub: officer.id,
      role: officer.role,
      stationId: officer.stationId,
      badgeNumber: officer.badgeNumber,
    });

    await recordAuditLog({
      actorId: officer.id,
      actorType: 'officer',
      action: 'report_access_attempt',
      resourceType: 'invite_token',
      resourceId: invite.id,
      outcome: 'SUCCESS',
    });

    return reply.status(200).send({
      token: jwtToken,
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

  /**
   * DELETE /api/v1/invites/:token
   * Revoke an outstanding invite link (supervisor / admin only).
   */
  fastify.delete('/api/v1/invites/:token', {
    preHandler: [requireOfficer(['supervisor', 'admin'])],
  }, async (req, reply) => {
    const { token } = z.object({ token: z.string() }).parse(req.params);
    const actor = req.officer!;

    const [invite] = await db
      .select()
      .from(inviteTokens)
      .where(eq(inviteTokens.token, token))
      .limit(1);

    if (!invite) {
      throw new NotFoundError('Invite token not found');
    }

    // Supervisors may only revoke invites for their station
    if (actor.role === 'supervisor') {
      const [target] = await db
        .select({ stationId: officers.stationId })
        .from(officers)
        .where(eq(officers.id, invite.officerId))
        .limit(1);
      if (!target || target.stationId !== actor.stationId) {
        throw new ForbiddenError('You may only revoke invite links for your own station');
      }
    }

    await db
      .update(inviteTokens)
      .set({ revokedAt: new Date() })
      .where(eq(inviteTokens.id, invite.id));

    return reply.status(200).send({ revoked: true });
  });
}
