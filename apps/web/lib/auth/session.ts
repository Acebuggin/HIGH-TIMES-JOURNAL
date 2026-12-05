import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { sessions, users } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';

export const SESSION_COOKIE = 'htt_session';
const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  sessionId?: string;
  email: string;
  displayName: string;
  role: 'customer' | 'admin';
  emailVerified: boolean;
  suspended: boolean;
  timezone: string;
  currency: string;
  sessionStart: string;
  sessionEnd: string;
  storageAllowanceBytes: number;
  featureFlags: Record<string, boolean>;
  mfaEnabled: boolean;
}

/**
 * Reads the signed-in user or redirects to login. Layouts and pages render in
 * parallel in the App Router, so a page must never assume the layout's redirect
 * already happened — use this instead of a non-null assertion.
 */
export async function requireUser(nextPath = '/dashboard') {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireAdmin(nextPath = '/admin') {
  const user = await requireUser(nextPath);
  if (user.role !== 'admin') redirect('/dashboard');
  // Mandatory second factor: the owner console never renders without TOTP.
  if (!user.mfaEnabled) redirect('/settings?section=security&mfa=required');
  return user;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

function deviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  const browser = ua.includes('edg/')
    ? 'Edge'
    : ua.includes('chrome')
      ? 'Chrome'
      : ua.includes('safari') && !ua.includes('chrome')
        ? 'Safari'
        : ua.includes('firefox')
          ? 'Firefox'
          : 'Browser';
  const os = ua.includes('iphone')
    ? 'iPhone'
    : ua.includes('ipad')
      ? 'iPad'
      : ua.includes('android')
        ? 'Android'
        : ua.includes('mac os')
          ? 'macOS'
          : ua.includes('windows')
            ? 'Windows'
            : ua.includes('linux')
              ? 'Linux'
              : 'Unknown OS';
  return `${browser} on ${os}`;
}

export interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

export async function createSession(userId: string, meta: SessionMeta = {}): Promise<string> {
  const db = getSystemDb();
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    userAgent: (meta.userAgent ?? '').slice(0, 500),
    ipAddress: (meta.ip ?? '').slice(0, 100),
    deviceLabel: deviceLabel(meta.userAgent ?? ''),
    expiresAt,
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_DAYS * 24 * 60 * 60));
  return token;
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await getSystemDb()
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.tokenHash, hashToken(token)));
  }
  store.set(SESSION_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getSystemDb();
  const rows = await db
    .select({
      sessionId: sessions.id,
      lastSeenAt: sessions.lastSeenAt,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
        isNull(users.deletedAt)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  // Touch at most once every five minutes to avoid a write on every request.
  if (Date.now() - new Date(row.lastSeenAt).getTime() > 5 * 60 * 1000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.sessionId));
  }

  const user = row.user;
  return {
    id: user.id,
    sessionId: row.sessionId,
    email: user.email,
    displayName: user.displayName,
    role: user.role === 'admin' ? 'admin' : 'customer',
    emailVerified: Boolean(user.emailVerifiedAt),
    suspended: Boolean(user.suspendedAt),
    timezone: user.timezone,
    currency: user.currency,
    sessionStart: user.sessionStart,
    sessionEnd: user.sessionEnd,
    storageAllowanceBytes: user.storageAllowanceBytes,
    featureFlags: user.featureFlags ?? {},
    mfaEnabled: user.mfaEnabled,
  };
}

export async function listSessions(userId: string) {
  const db = getSystemDb();
  return db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .orderBy(sessions.lastSeenAt);
}
