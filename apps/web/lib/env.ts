import path from 'node:path';
import { workspaceRoot } from '@htt/db';

const DEV_SECRET = 'htt-development-only-secret-do-not-use-in-production-32b';

/**
 * Central accessor for server secrets. Development falls back to a fixed
 * local-only value so the platform runs without credentials; production refuses
 * to start an operation that depends on an unset secret rather than silently
 * weakening it.
 */
export function authSecret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET must be at least 32 characters in production.');
  }
  return DEV_SECRET;
}

export function fileSigningSecret(): string {
  const value = process.env.FILE_SIGNING_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!value || value.length < 32) {
      throw new Error('FILE_SIGNING_SECRET must be at least 32 characters in production.');
    }
    if (value === process.env.AUTH_SECRET) {
      throw new Error('FILE_SIGNING_SECRET must be distinct from AUTH_SECRET in production.');
    }
    return value;
  }
  return value && value.length >= 32 ? value : authSecret();
}

export function uploadDir(): string {
  if (process.env.UPLOAD_DIR) return process.env.UPLOAD_DIR;
  return path.join(workspaceRoot(), '.data/uploads');
}

export function appOrigin(): string {
  const configured = process.env.APP_ORIGIN?.replace(/\/$/, '');
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('APP_ORIGIN must be set in production, or emailed links point at localhost.');
  }
  return 'http://127.0.0.1:3100';
}

export function appVersion(): string {
  return process.env.APP_VERSION ?? '2.0.0';
}

export function s3Config() {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) return null;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID ?? '';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? '';
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('S3_BUCKET is set but S3_ACCESS_KEY_ID or S3_SECRET_ACCESS_KEY is missing.');
  }
  return {
    bucket,
    region: process.env.S3_REGION ?? 'us-east-1',
    endpoint: process.env.S3_ENDPOINT?.replace(/\/$/, '') ?? null,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === '1',
  };
}
