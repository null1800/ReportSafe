import { FastifyInstance } from 'fastify';
import { checkDatabaseConnection } from '../../db/index.js';
import { config } from '../../config/index.js';

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get('/health', async (_req, reply) => {
    return reply.status(200).send({
      status: 'ok',
      service: 'report-safe-api',
      environment: config.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });

  fastify.get('/health/ready', async (_req, reply) => {
    const dbStatus = await checkDatabaseConnection();

    const isReady = dbStatus.ok;
    const statusCode = isReady ? 200 : 503;

    return reply.status(statusCode).send({
      status: isReady ? 'ready' : 'unhealthy',
      database: dbStatus,
      timestamp: new Date().toISOString()
    });
  });
}
