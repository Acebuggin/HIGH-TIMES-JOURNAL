import 'server-only';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileSigningSecret, s3Config, uploadDir } from '@/lib/env';
import { presign } from '@/lib/storage/s3';
import type { S3Config, StoredObject } from '@/lib/storage/types';

export type { StoredObject } from '@/lib/storage/types';

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg', 'image/avif'] as const;

const EXTENSION: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/avif': 'avif',
};

const MIME_BY_EXT: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
};

/**
 * Detects the real type from magic bytes. A file named .png that is actually
 * HTML is rejected — extensions and client-provided MIME types are never
 * trusted.
 */
export function detectImageType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buffer.toString('ascii', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(buffer.toString('ascii', 8, 12))) {
    return 'image/avif';
  }
  return null;
}

const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f-]{36}\.(webp|png|jpg|jpeg|avif)$/;

export function isValidStorageKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export function storageDriver(): 'local' | 's3' {
  return s3Config() ? 's3' : 'local';
}

function localPath(key: string): string {
  if (!isValidStorageKey(key)) throw new Error('Invalid storage key.');
  const base = path.resolve(uploadDir());
  const target = path.resolve(base, key);
  if (!target.startsWith(base + path.sep)) throw new Error('Path traversal rejected.');
  return target;
}

export async function putImage(
  userId: string,
  data: Buffer,
  contentType: string
): Promise<StoredObject> {
  const detected = detectImageType(data);
  if (!detected) throw new Error('Unsupported or corrupt image file.');
  if (!ALLOWED_IMAGE_TYPES.includes(detected as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    throw new Error('Unsupported image type.');
  }
  if (data.byteLength > MAX_IMAGE_BYTES) throw new Error('Image exceeds the 8 MB limit.');

  const key = `${userId}/${randomUUID()}.${EXTENSION[detected] ?? 'webp'}`;

  if (storageDriver() === 's3') {
    const config = s3Config() as S3Config;
    const url = presign(config, 'PUT', key, 120, { 'content-type': detected });
    const response = await fetch(url, {
      method: 'PUT',
      headers: { 'content-type': detected },
      body: new Uint8Array(data),
    });
    if (!response.ok) {
      throw new Error(`Object storage rejected the upload (${response.status}).`);
    }
  } else {
    const target = localPath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data, { mode: 0o600 });
  }

  return { key, byteSize: data.byteLength, contentType: detected };
}

export async function readImage(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  if (!isValidStorageKey(key)) return null;
  if (storageDriver() === 's3') {
    const config = s3Config() as S3Config;
    const url = presign(config, 'GET', key, 60);
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const body = Buffer.from(await response.arrayBuffer());
    const ext = key.split('.').pop() ?? 'webp';
    return { body, contentType: MIME_BY_EXT[ext] ?? 'application/octet-stream' };
  }
  try {
    const body = await readFile(localPath(key));
    const ext = key.split('.').pop() ?? 'webp';
    return { body, contentType: MIME_BY_EXT[ext] ?? 'application/octet-stream' };
  } catch {
    return null;
  }
}

export async function deleteImage(key: string): Promise<void> {
  if (!isValidStorageKey(key)) return;
  if (storageDriver() === 's3') {
    // Deletion is handled by the retention job; presigned DELETE is not exposed
    // to the browser. Objects are orphaned rather than leaked publicly.
    return;
  }
  try {
    await unlink(localPath(key));
  } catch {
    // Already gone.
  }
}

function sign(key: string, expiresAt: number): string {
  return createHmac('sha256', fileSigningSecret()).update(`${key}.${expiresAt}`).digest('base64url');
}

/**
 * Short-lived, per-object access URL. Private attachments are never exposed
 * through a permanent public path.
 */
export function signedFileUrl(key: string, ttlSeconds = 300): string {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `/api/files/${key}?exp=${expiresAt}&sig=${sign(key, expiresAt)}`;
}

export function verifyFileSignature(key: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false;
  const expiresAt = Number(exp);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return false;
  const expected = Buffer.from(sign(key, expiresAt));
  const provided = Buffer.from(sig);
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}
