import pino from 'pino';
import { config } from '../config/index.js';

export const logger = pino({
  level: config.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-report-secret"]',
      'recoverySecret',
      'recovery_secret',
      'credential_hash',
      'password',
      'password_hash',
      'messageBody',
      'body.messageBody',
      'body.recoverySecret',
      'body.password',
      'body.coordinates',
      'coordinates',
      'latitude',
      'longitude',
      'exactLocation',
      'req.body.recoverySecret',
      'req.body.password',
      'req.body.messageBody',
      'req.body.coordinates'
    ],
    censor: '[REDACTED_PRIVACY]'
  },
  transport: config.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'SYS:HH:MM:ss'
        }
      }
    : undefined
});
