import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../config/index.js';

const s3 = config.EVIDENCE_STORAGE_MODE === 's3'
  ? new S3Client({
      region: config.S3_REGION,
      endpoint: config.S3_ENDPOINT,
      forcePathStyle: Boolean(config.S3_ENDPOINT),
    })
  : null;

export async function putEvidence(storageKey: string, filePath: string, mimeType: string): Promise<void> {
  if (!s3) {
    return;
  }
  if (!config.S3_BUCKET) {
    throw new Error('S3_BUCKET is required when EVIDENCE_STORAGE_MODE=s3');
  }
  const body = createReadStream(filePath);
  await s3.send(new PutObjectCommand({
    Bucket: config.S3_BUCKET,
    Key: storageKey,
    Body: body,
    ContentType: mimeType,
  }));
  await fs.rm(filePath, { force: true });
}

export async function getEvidence(storageKey: string): Promise<Buffer | Readable | null> {
  if (!s3) {
    const fullPath = path.resolve(config.EVIDENCE_UPLOAD_DIR, storageKey);
    return fs.readFile(fullPath).catch(() => null);
  }
  if (!config.S3_BUCKET) return null;
  try {
    const result = await s3.send(new GetObjectCommand({
      Bucket: config.S3_BUCKET,
      Key: storageKey,
    }));
    return result.Body as Readable;
  } catch {
    return null;
  }
}

export async function deleteEvidence(storageKey: string): Promise<void> {
  if (!s3) {
    await fs.rm(path.resolve(config.EVIDENCE_UPLOAD_DIR, storageKey), { force: true });
    return;
  }
  if (!config.S3_BUCKET) return;
  await s3.send(new DeleteObjectCommand({
    Bucket: config.S3_BUCKET,
    Key: storageKey,
  }));
}
