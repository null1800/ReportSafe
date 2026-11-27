import { buildApp } from './app.js';
import { config } from './config/index.js';
import { logger } from './lib/logger.js';
import { pool } from './db/index.js';
import { redis } from './lib/redis.js';

async function main() {
  try {
    const app = await buildApp();

    await app.listen({
      port: config.PORT,
      host: config.HOST,
    });

    logger.info(`🚀 Report Safe API server listening at http://${config.HOST}:${config.PORT}`);

    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Shutting down gracefully...`);
      try {
        await app.close();
        await pool.end();
        redis.disconnect();
        logger.info('Database pool, Redis, and Fastify server closed.');
        process.exit(0);
      } catch (err) {
        logger.error(err, 'Error during graceful shutdown');
        process.exit(1);
      }
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  } catch (err) {
    logger.fatal(err, 'Fatal error starting Report Safe API server');
    process.exit(1);
  }
}

main();
