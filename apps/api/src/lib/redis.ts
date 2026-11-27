import { Redis } from 'ioredis';
import { config } from '../config/index.js';
import { logger } from './logger.js';

export const redis = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redis.on('error', (err) => {
  logger.error(err, 'Redis client error');
});

export const CITIZEN_SESSION_TTL_SECONDS = 30 * 60; // 30 minutes
export const CITIZEN_SESSION_PREFIX = 'citizen:session:';

export interface CitizenSessionPayload {
  reportId: string;
  publicReference: string;
}
