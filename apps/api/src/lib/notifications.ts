import { config } from '../config/index.js';
import { logger } from './logger.js';
import { Queue, Worker } from 'bullmq';

export interface NotificationPayload {
  type: 'alert_published' | 'invite_created';
  resourceId: string;
  title?: string;
  message?: string;
  targetArea?: string;
  inviteUrl?: string;
  expiresAt?: string;
  createdAt: string;
}

export async function dispatchNotification(payload: NotificationPayload): Promise<boolean> {
  if (!config.NOTIFICATION_WEBHOOK_URL) return false;
  await notificationQueue?.add(payload.type, payload, {
    attempts: 5,
    backoff: { type: 'exponential', delay: 30_000 },
    removeOnComplete: 100,
    removeOnFail: 1000,
  });
  return true;
}

export const notificationQueue = config.NOTIFICATION_WEBHOOK_URL
  ? new Queue('reportsafe-notifications', { connection: { url: config.REDIS_URL } })
  : null;

export const notificationWorker = config.NOTIFICATION_WEBHOOK_URL
  ? new Worker(
    'reportsafe-notifications',
    async (job) => {
    const payload = job.data as NotificationPayload;
    if (!config.NOTIFICATION_WEBHOOK_URL) return;

    const response = await fetch(config.NOTIFICATION_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-ReportSafe-Event': payload.type,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      throw new Error(`Notification webhook returned HTTP ${response.status}`);
    }
    },
    { connection: { url: config.REDIS_URL } }
  )
  : null;

notificationWorker?.on('failed', (job, error) => {
  logger.error(
    { err: error, jobId: job?.id, notificationType: job?.data?.type },
    'Notification queue job failed'
  );
});
