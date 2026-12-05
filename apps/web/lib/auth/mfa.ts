import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { users } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';
import { authSecret } from '@/lib/env';
import { verifyPassword } from '@/lib/auth/password';
import { sessionCookieOptions } from '@/lib/auth/session';
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  matchesRecoveryCode,
  otpauthUrl,
  verifyTotp,
} from '@/lib/auth/totp';

const PENDING_COOKIE = 'htt_mfa_pending';
const RECOVERY_COOKIE = 'htt_mfa_codes';
const PENDING_SECONDS = 10 * 60;
const RECOVERY_COOKIE_SECONDS = 10 * 60;

function sign(value: string): string {
  return createHmac('sha256', authSecret()).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/* -------------------------------------------------------------------------- */
/* Pending second factor                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Set only after a correct password on an MFA-enabled account. It carries no
 * authorisation beyond "this browser may submit one TOTP challenge for this
 * user", is HTTP-only, and expires in ten minutes.
 */
export async function setPendingMfa(userId: string): Promise<void> {
  const expires = Date.now() + PENDING_SECONDS * 1000;
  const payload = `${userId}.${expires}`;
  const store = await cookies();
  store.set(PENDING_COOKIE, `${payload}.${sign(payload)}`, sessionCookieOptions(PENDING_SECONDS));
}

export async function clearPendingMfa(): Promise<void> {
  const store = await cookies();
  store.set(PENDING_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
}

export async function readPendingMfa(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(PENDING_COOKIE)?.value;
  if (!raw) return null;
  const [userId, expires, signature] = raw.split('.');
  if (!userId || !expires || !signature) return null;
  if (!safeEqual(signature, sign(`${userId}.${expires}`))) return null;
  if (Number(expires) < Date.now()) return null;
  return userId;
}

/* -------------------------------------------------------------------------- */
/* Enrolment                                                                   */
/* -------------------------------------------------------------------------- */

export interface MfaState {
  enabled: boolean;
  pendingSecret: string | null;
  otpauth: string | null;
  recoveryCodesRemaining: number;
}

export async function getMfaState(userId: string, email: string): Promise<MfaState> {
  const rows = await getSystemDb()
    .select({
      secret: users.mfaSecret,
      enabled: users.mfaEnabled,
      codes: users.mfaRecoveryCodes,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const row = rows[0];
  return {
    enabled: Boolean(row?.enabled),
    pendingSecret: row && !row.enabled ? row.secret : null,
    otpauth: row && !row.enabled && row.secret ? otpauthUrl(row.secret, email) : null,
    recoveryCodesRemaining: row?.codes?.length ?? 0,
  };
}

export async function beginMfaEnrolment(userId: string): Promise<void> {
  const dbc = getSystemDb();
  const rows = await dbc
    .select({ mfaEnabled: users.mfaEnabled })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (rows[0]?.mfaEnabled) {
    throw new Error('Two-factor authentication is already enabled. Disable it first before re-enrolling.');
  }
  const secret = generateTotpSecret();
  await dbc
    .update(users)
    .set({ mfaSecret: secret, mfaEnabled: false, mfaRecoveryCodes: [], mfaLastCounter: 0, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function cancelMfaEnrolment(userId: string): Promise<void> {
  await getSystemDb()
    .update(users)
    .set({ mfaSecret: null, mfaEnabled: false, mfaRecoveryCodes: [], updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function confirmMfaEnrolment(userId: string, code: string): Promise<string[] | null> {
  const rows = await getSystemDb()
    .select({ secret: users.mfaSecret, enabled: users.mfaEnabled })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const secret = rows[0]?.secret;
  if (!secret) return null;

  const result = verifyTotp(secret, code, { lastCounter: 0 });
  if (!result.ok) return null;

  const recoveryCodes = generateRecoveryCodes();
  const hashes = recoveryCodes.map((recovery) => hashRecoveryCode(userId, recovery));
  await getSystemDb()
    .update(users)
    .set({
      mfaEnabled: true,
      mfaRecoveryCodes: hashes,
      mfaLastCounter: result.counter ?? 0,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  await setRecoveryCodesCookie(recoveryCodes);
  return recoveryCodes;
}

/** Requires both the password and a current code (or a recovery code). */
export async function disableMfa(userId: string, password: string, code: string): Promise<boolean> {
  const rows = await getSystemDb().select().from(users).where(eq(users.id, userId)).limit(1);
  const row = rows[0];
  if (!row || !row.mfaSecret) return false;
  if (!(await verifyPassword(password, row.passwordHash))) return false;

  const recoveryIndex = matchesRecoveryCode(userId, code, row.mfaRecoveryCodes ?? []);
  const valid = recoveryIndex >= 0 || verifyTotp(row.mfaSecret, code).ok;
  if (!valid) return false;

  await getSystemDb()
    .update(users)
    .set({ mfaSecret: null, mfaEnabled: false, mfaRecoveryCodes: [], mfaLastCounter: 0, updatedAt: new Date() })
    .where(eq(users.id, userId));
  return true;
}

/* -------------------------------------------------------------------------- */
/* Login challenge                                                             */
/* -------------------------------------------------------------------------- */

export type MfaLoginResult =
  | { ok: true; usedRecovery: boolean; user: { id: string; role: 'admin' | 'customer' } }
  | { ok: false; reason: 'not_enabled' | 'invalid' | 'replayed' };

/**
 * Verifies a challenge for an account that already passed its password step.
 * Recovery codes are single-use: using one disables MFA and requires re-enrolment.
 */
export async function verifyMfaLogin(userId: string, input: string): Promise<MfaLoginResult> {
  const rows = await getSystemDb().select().from(users).where(eq(users.id, userId)).limit(1);
  const row = rows[0];
  if (!row?.mfaEnabled || !row.mfaSecret) return { ok: false, reason: 'not_enabled' };

  const user = { id: row.id, role: (row.role === 'admin' ? 'admin' : 'customer') as 'admin' | 'customer' };

  const recoveryIndex = matchesRecoveryCode(userId, input, row.mfaRecoveryCodes ?? []);
  if (recoveryIndex >= 0) {
    const remaining = [...(row.mfaRecoveryCodes ?? [])];
    remaining.splice(recoveryIndex, 1);
    // A recovery code is a one-time bypass: MFA turns off and must be re-enrolled.
    await getSystemDb()
      .update(users)
      .set({
        mfaEnabled: false,
        mfaSecret: null,
        mfaRecoveryCodes: remaining,
        mfaLastCounter: 0,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    return { ok: true, usedRecovery: true, user };
  }

  const result = verifyTotp(row.mfaSecret, input, { lastCounter: row.mfaLastCounter });
  if (!result.ok) {
    return { ok: false, reason: result.reason === 'replayed' ? 'replayed' : 'invalid' };
  }
  await getSystemDb()
    .update(users)
    .set({ mfaLastCounter: result.counter ?? 0, updatedAt: new Date() })
    .where(eq(users.id, userId));
  return { ok: true, usedRecovery: false, user };
}

/* -------------------------------------------------------------------------- */
/* One-time recovery-code display                                              */
/* -------------------------------------------------------------------------- */

export async function setRecoveryCodesCookie(codes: string[]): Promise<void> {
  const payload = Buffer.from(JSON.stringify(codes)).toString('base64url');
  const store = await cookies();
  store.set(RECOVERY_COOKIE, `${payload}.${sign(payload)}`, sessionCookieOptions(RECOVERY_COOKIE_SECONDS));
}

export async function readRecoveryCodesCookie(): Promise<string[] | null> {
  const store = await cookies();
  const raw = store.get(RECOVERY_COOKIE)?.value;
  if (!raw) return null;
  const [payload, signature] = raw.split('.');
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Array.isArray(parsed) ? parsed.filter((code): code is string => typeof code === 'string') : null;
  } catch {
    return null;
  }
}

export async function clearRecoveryCodesCookie(): Promise<void> {
  const store = await cookies();
  store.set(RECOVERY_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
}
