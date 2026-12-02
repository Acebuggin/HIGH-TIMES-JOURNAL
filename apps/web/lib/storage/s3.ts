import { createHash, createHmac } from 'node:crypto';
import type { S3Config } from '@/lib/storage/types';

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac('sha256', key).update(value).digest();
}

function encodeKey(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
}

function hostFor(config: S3Config): string {
  if (config.endpoint) {
    return config.endpoint.replace(/^https?:\/\//, '');
  }
  return `${config.bucket}.s3.${config.region}.amazonaws.com`;
}

function objectPath(config: S3Config, key: string): string {
  const encoded = encodeKey(key);
  if (config.endpoint) {
    return config.forcePathStyle ? `/${config.bucket}/${encoded}` : `/${encoded}`;
  }
  return `/${encoded}`;
}

/**
 * AWS Signature Version 4 query-string presigning for GET, PUT and DELETE.
 * Used for private object storage (S3, R2, MinIO, Wasabi). No public ACLs and
 * no permanent object URLs: every link is short-lived and signed per request.
 */
export function presign(
  config: S3Config,
  method: 'GET' | 'PUT' | 'DELETE',
  key: string,
  expiresInSeconds = 300,
  extraHeaders: Record<string, string> = {}
): string {
  const host = hostFor(config);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${config.region}/s3/aws4_request`;

  const headers: Record<string, string> = { host, ...extraHeaders };
  const signedHeaderNames = Object.keys(headers)
    .map((name) => name.toLowerCase())
    .sort();
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${String(headers[name] ?? headers[name.toUpperCase()] ?? '').trim()}\n`)
    .join('');
  const signedHeaders = signedHeaderNames.join(';');

  const query = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${config.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(Math.min(Math.max(expiresInSeconds, 1), 604800)),
    'X-Amz-SignedHeaders': signedHeaders,
  });
  const canonicalQuery = [...query.entries()]
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .sort()
    .join('&');

  const canonicalRequest = [
    method,
    objectPath(config, key),
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const scheme = config.endpoint?.startsWith('http://') ? 'http' : 'https';
  return `${scheme}://${host}${objectPath(config, key)}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
