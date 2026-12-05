import { eq, sql } from 'drizzle-orm';
import { rateLimits } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window limiter backed by PostgreSQL so limits survive restarts and are
 * shared by every application instance. Intended for auth, uploads and email;
 * it is not a substitute for edge-level DDoS protection.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  // Local end-to-end runs legitimately sign in many times from one IP.
  // Never available in production.
  if (process.env.NODE_ENV !== 'production' && process.env.RATE_LIMIT_DISABLED === '1') {
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
  }
  const db = getSystemDb();
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowSeconds * 1000);

  const rows = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowStart} < ${windowStart.toISOString()}::timestamptz THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.windowStart} < ${windowStart.toISOString()}::timestamptz THEN ${now.toISOString()}::timestamptz ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning({ count: rateLimits.count, windowStart: rateLimits.windowStart });

  const row = rows[0];
  const count = row?.count ?? 1;
  const start = row?.windowStart ? new Date(row.windowStart) : now;
  const elapsed = (now.getTime() - start.getTime()) / 1000;
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil(windowSeconds - elapsed)),
  };
}

export async function resetRateLimit(key: string): Promise<void> {
  await getSystemDb().delete(rateLimits).where(eq(rateLimits.key, key));
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return headers.get('x-real-ip') ?? 'unknown';
}
