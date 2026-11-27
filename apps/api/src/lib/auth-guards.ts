import { FastifyReply, FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PoolClient } from 'pg';
import { db, pool } from '../db/index.js';
import * as schema from '../db/schema/index.js';
import { officers } from '../db/schema/index.js';
import { verifyOfficerJwt, OfficerJwtPayload } from './jwt.js';
import { redis, CITIZEN_SESSION_PREFIX, CitizenSessionPayload } from './redis.js';
import { UnauthorizedError, ForbiddenError } from './errors.js';

declare module 'fastify' {
  interface FastifyRequest {
    officer?: OfficerJwtPayload;
    citizenSession?: CitizenSessionPayload;
    rlsDb?: NodePgDatabase<typeof schema>;
    rlsCommit?: () => Promise<void>;
    rlsRollback?: () => Promise<void>;
  }
}

function extractBearerToken(req: FastifyRequest): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

/**
 * Stamps PostgreSQL session-local variables so RLS policies can read them.
 * Must be called inside a pg-pool client checkout for the current request.
 *
 * We run a single SET LOCAL … per authenticated request using the shared pool;
 * because SET LOCAL scopes to the current transaction it has no effect on
 * connection-pool reuse — but we wrap it in a lightweight transaction boundary
 * so the variables are visible during the life of the request handler.
 */
async function stampRlsContext(
  officerId: string,
  role: string,
  stationId: string
): Promise<{ client: PoolClient; rlsDb: NodePgDatabase<typeof schema> }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL app.current_officer_id   = '${officerId.replace(/'/g, "''")}'`);
    await client.query(`SET LOCAL app.current_officer_role = '${role.replace(/'/g, "''")}'`);
    await client.query(`SET LOCAL app.current_station_id   = '${stationId.replace(/'/g, "''")}'`);
    return { client, rlsDb: drizzle(client, { schema }) };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    client.release();
    throw error;
  }
}

/**
 * Fastify preHandler factory that verifies an officer JWT and optionally enforces RBAC roles.
 * Also stamps PostgreSQL session variables for RLS enforcement.
 */
export function requireOfficer(allowedRoles?: Array<'officer' | 'supervisor' | 'admin'>) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Missing officer authorization token');
    }

    const payload = await verifyOfficerJwt(token);
    if (!payload) {
      throw new UnauthorizedError('Invalid or expired officer token');
    }

    // Verify officer is still active in DB
    const [officer] = await db
      .select({ id: officers.id, active: officers.active, role: officers.role, stationId: officers.stationId })
      .from(officers)
      .where(eq(officers.id, payload.sub))
      .limit(1);

    if (!officer || !officer.active) {
      throw new UnauthorizedError('Officer account is inactive or not found');
    }

    if (allowedRoles && !allowedRoles.includes(officer.role)) {
      throw new ForbiddenError('Insufficient role permissions for this operation');
    }

    req.officer = {
      ...payload,
      role: officer.role,
      stationId: officer.stationId,
    };

    const rls = await stampRlsContext(officer.id, officer.role, officer.stationId);
    req.rlsDb = rls.rlsDb;
    let released = false;
    const release = async (commit: boolean) => {
      if (released) return;
      released = true;
      try {
        if (commit) await rls.client.query('COMMIT');
        else await rls.client.query('ROLLBACK');
      } catch {
        await rls.client.query('ROLLBACK').catch(() => undefined);
      } finally {
        rls.client.release();
      }
    };
    req.rlsCommit = () => release(true);
    req.rlsRollback = () => release(false);
  };
}

/**
 * Fastify preHandler that verifies an ephemeral citizen report-scoped session token in Redis.
 * Accepts either `X-Report-Session: <token>` or `Authorization: Bearer <token>`.
 */
export async function requireCitizenSession(req: FastifyRequest) {
  const headerToken = req.headers['x-report-session'];
  const token =
    (typeof headerToken === 'string' ? headerToken.trim() : null) ||
    extractBearerToken(req);

  if (!token) {
    throw new UnauthorizedError('Missing citizen report session token');
  }

  const raw = await redis.get(`${CITIZEN_SESSION_PREFIX}${token}`);
  if (!raw) {
    throw new UnauthorizedError('Report session is invalid or has expired');
  }

  try {
    req.citizenSession = JSON.parse(raw) as CitizenSessionPayload;
  } catch {
    throw new UnauthorizedError('Corrupted report session');
  }
}
