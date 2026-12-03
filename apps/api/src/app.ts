import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import { logger } from './lib/logger.js';
import { errorHandler } from './lib/errors.js';
import { config } from './config/index.js';
import { redis } from './lib/redis.js';
import { healthRoutes } from './modules/health/routes.js';
import { reportRoutes } from './modules/reports/routes.js';
import { officerRoutes } from './modules/officers/routes.js';
import { evidenceRoutes } from './modules/evidence/routes.js';
import { alertRoutes } from './modules/alerts/routes.js';
import { inviteRoutes } from './modules/invites/routes.js';
import { auditRoutes } from './modules/officers/audit-routes.js';
import { organisationRoutes } from './modules/organisation/routes.js';

export async function buildApp() {
  const app = Fastify({
    loggerInstance: logger,
    trustProxy: true,
  });

  app.addHook('onSend', async (req, _reply, payload) => {
    await req.rlsCommit?.();
    return payload;
  });

  app.addHook('onError', async (req, _reply, _error) => {
    await req.rlsRollback?.();
  });

  // Security headers
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
      },
    },
  });

  // CORS configuration
  const allowedOrigins = config.ALLOWED_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      callback(null, allowedOrigins.includes(origin));
    },
    credentials: true,
  });

  // Global rate limiting backed by Redis (in-memory during tests)
  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
    redis: config.NODE_ENV === 'test' ? undefined : redis,
    skipOnError: true,
  });

  // Multipart file upload support (10 MB max per file)
  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
    },
  });

  // Global custom error handler
  app.setErrorHandler(errorHandler);

  // Register application routes
  await app.register(healthRoutes);
  await app.register(reportRoutes);
  await app.register(officerRoutes);
  await app.register(evidenceRoutes);
  await app.register(alertRoutes);
  await app.register(inviteRoutes);
  await app.register(auditRoutes);
  await app.register(organisationRoutes);

  // Root welcome route
  app.get('/', async () => {
    return {
      name: 'Report Safe API',
      version: '1.0.0',
      description: 'Anonymous Mobile Crime Reporting & Public Safety Alerts (Lusaka Prototype)',
      documentation: '/docs',
      health: '/health',
    };
  });

  return app;
}
