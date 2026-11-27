import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { config } from '../config/index.js';
import * as schema from './schema/index.js';
import { logger } from '../lib/logger.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error(err, 'Unexpected error on idle database client');
});

export const db = drizzle(pool, { schema });

/**
 * Checks database connectivity and PostGIS extension availability
 */
export async function checkDatabaseConnection(): Promise<{ ok: boolean; postgis: boolean; error?: string }> {
  try {
    const client = await pool.connect();
    try {
      const res = await client.query('SELECT 1 as connected');
      let postgis = false;
      try {
        const postgisRes = await client.query("SELECT PostGIS_Version() as version");
        postgis = Boolean(postgisRes.rows[0]?.version);
      } catch {
        postgis = false;
      }
      return { ok: res.rows[0]?.connected === 1, postgis };
    } finally {
      client.release();
    }
  } catch (err: any) {
    return { ok: false, postgis: false, error: err.message };
  }
}
