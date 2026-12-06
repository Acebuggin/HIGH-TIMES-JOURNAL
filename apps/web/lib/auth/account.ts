import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import { authTokens, securityEvents, sessions, tradingAccounts, users } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';
import { systemDb } from '@/lib/db';
import { checkPasswordStrength, hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSession, hashToken, type SessionMeta, type SessionUser } from '@/lib/auth/session';
import { resetEmail, sendEmail, verificationEmail } from '@/lib/email';
import { audit } from '@/lib/audit';
import { startTrial } from '@/lib/billing/trial';

export class AuthError extends Error {
  code: string;
  constructor(message: string, code = 'auth_error') {
    super(message);
    this.code = code;
    this.name = 'AuthError';
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isAdminEmail(email: string): boolean {
  const allow = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  return Boolean(allow) && allow === email;
}

async function issueToken(userId: string, kind: 'verify' | 'reset', ttlMs: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await getSystemDb().insert(authTokens).values({
    userId,
    kind,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return token;
}

async function consumeToken(token: string, kind: 'verify' | 'reset'): Promise<string> {
  const dbc = getSystemDb();
  const rows = await dbc
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, hashToken(token)),
        eq(authTokens.kind, kind),
        isNull(authTokens.consumedAt),
        gt(authTokens.expiresAt, new Date())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) throw new AuthError('This link is invalid or has expired.', 'token_invalid');
  await dbc.update(authTokens).set({ consumedAt: new Date() }).where(eq(authTokens.id, row.id));
  return row.userId;
}

async function logSecurity(
  kind: string,
  detail: string,
  meta: SessionMeta,
  userId?: string,
  severity = 'info'
): Promise<void> {
  await getSystemDb()
    .insert(securityEvents)
    .values({
      userId: userId ?? null,
      kind,
      severity,
      detail: detail.slice(0, 500),
      ipAddress: (meta.ip ?? '').slice(0, 100),
      userAgent: (meta.userAgent ?? '').slice(0, 500),
    });
}

export interface RegisterInput {
  email: string;
  password: string;
  displayName?: string;
  timezone?: string;
}

export async function registerUser(input: RegisterInput, meta: SessionMeta): Promise<SessionUser> {
  await systemDb();
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new AuthError('Enter a valid email address.', 'email_invalid');
  }
  const strength = checkPasswordStrength(input.password);
  if (!strength.ok) throw new AuthError(strength.message ?? 'Choose a stronger password.', 'password_weak');

  const dbc = getSystemDb();
  const existing = await dbc.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    throw new AuthError('An account with that email already exists.', 'email_taken');
  }

  const passwordHash = await hashPassword(input.password);
  const rows = await dbc
    .insert(users)
    .values({
      email,
      passwordHash,
      displayName: (input.displayName ?? '').trim().slice(0, 80),
      role: isAdminEmail(email) ? 'admin' : 'customer',
      timezone: input.timezone ?? 'America/New_York',
    })
    .returning();
  const user = rows[0];
  if (!user) throw new AuthError('Could not create the account.', 'create_failed');

  // Full access for 14 days with no card, before any checkout is involved.
  await startTrial(user.id);

  // A default paper account means the terminal is usable immediately.
  await dbc.insert(tradingAccounts).values({
    userId: user.id,
    name: 'Main Account',
    firm: '',
    type: 'personal',
    startingBalance: 0,
    currency: 'USD',
    notes: 'Created automatically.',
  });

  const token = await issueToken(user.id, 'verify', 24 * 60 * 60 * 1000);
  const message = verificationEmail(user.displayName, token);
  await sendEmail({ ...message, to: email });
  await logSecurity('account_created', `New account ${email}`, meta, user.id);
  await audit({ actorId: user.id, actorRole: user.role, action: 'user.register', targetType: 'user', targetId: user.id, ip: meta.ip });

  await createSession(user.id, meta);
  return toSessionUser(user);
}

export async function signInWithOAuthProvider(
  input: { provider: 'google' | 'apple'; email: string; displayName?: string },
  meta: SessionMeta
): Promise<SessionUser> {
  await systemDb();
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new AuthError('Provider did not return a valid email address.', 'email_invalid');
  }
  const dbc = getSystemDb();
  const existingRows = await dbc.select().from(users).where(eq(users.email, email)).limit(1);
  let user = existingRows[0];

  if (user) {
    if (user.deletedAt) throw new AuthError('This account has been closed.', 'account_closed');
    if (user.suspendedAt) throw new AuthError('This account is suspended.', 'account_suspended');
    if (!user.emailVerifiedAt) {
      const updated = await dbc
        .update(users)
        .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
      user = updated[0] ?? user;
    }
    await logSecurity('oauth_login', `Signed in with ${input.provider}`, meta, user.id);
    await audit({
      actorId: user.id,
      actorRole: user.role,
      action: `user.oauth_${input.provider}`,
      targetType: 'user',
      targetId: user.id,
      ip: meta.ip,
    });
    await createSession(user.id, meta);
    return toSessionUser(user);
  }

  const randomSecret = randomBytes(32).toString('base64url') + 'A1!';
  const passwordHash = await hashPassword(randomSecret);
  const rows = await dbc
    .insert(users)
    .values({
      email,
      passwordHash,
      displayName: (input.displayName ?? email.split('@')[0] ?? '').trim().slice(0, 80),
      role: isAdminEmail(email) ? 'admin' : 'customer',
      emailVerifiedAt: new Date(),
      timezone: 'America/New_York',
    })
    .returning();
  user = rows[0];
  if (!user) throw new AuthError('Could not create the account.', 'create_failed');

  await startTrial(user.id);
  await dbc.insert(tradingAccounts).values({
    userId: user.id,
    name: 'Main Account',
    firm: '',
    type: 'personal',
    startingBalance: 0,
    currency: 'USD',
    notes: `Created via ${input.provider}.`,
  });

  await logSecurity('account_created', `New ${input.provider} account ${email}`, meta, user.id);
  await audit({
    actorId: user.id,
    actorRole: user.role,
    action: `user.oauth_register_${input.provider}`,
    targetType: 'user',
    targetId: user.id,
    ip: meta.ip,
  });

  await createSession(user.id, meta);
  return toSessionUser(user);
}

export interface LoginResult {
  user: SessionUser;
  mfaRequired: boolean;
}

export async function loginUser(
  email: string,
  password: string,
  meta: SessionMeta
): Promise<LoginResult> {
  await systemDb();
  const normalized = normalizeEmail(email);
  const dbc = getSystemDb();
  const rows = await dbc.select().from(users).where(eq(users.email, normalized)).limit(1);
  const user = rows[0];

  // Always run a hash comparison so a missing account and a wrong password take
  // comparable time.
  const dummy = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : (await verifyPassword(password, dummy), false);

  if (!user || !valid) {
    await logSecurity('login_failed', `Failed login for ${normalized}`, meta, user?.id, 'warning');
    throw new AuthError('Email or password is incorrect.', 'credentials_invalid');
  }
  if (user.deletedAt) throw new AuthError('This account has been closed.', 'account_closed');
  if (user.suspendedAt) {
    await logSecurity('login_suspended', `Suspended login attempt for ${normalized}`, meta, user.id, 'warning');
    throw new AuthError(
      'This account is suspended. Contact support to restore access.',
      'account_suspended'
    );
  }

  if (user.mfaEnabled && user.mfaSecret) {
    // Password accepted, but no session is issued until the second factor is verified.
    await logSecurity('login_mfa_challenge', `Password accepted, MFA required for ${normalized}`, meta, user.id);
    return { user: toSessionUser(user), mfaRequired: true };
  }

  await createSession(user.id, meta);
  await logSecurity('login_success', `Login for ${normalized}`, meta, user.id);
  return { user: toSessionUser(user), mfaRequired: false };
}

export async function verifyEmail(token: string): Promise<void> {
  await systemDb();
  const userId = await consumeToken(token, 'verify');
  await getSystemDb().update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
}

/**
 * Re-issues the verification link for the signed-in account. Previous unused
 * verify tokens are consumed so only the newest link works.
 */
export async function resendVerification(userId: string, meta: SessionMeta): Promise<void> {
  await systemDb();
  const dbc = getSystemDb();
  const rows = await dbc
    .select({ email: users.email, displayName: users.displayName, emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = rows[0];
  if (!user) throw new AuthError('Account not found.', 'not_found');
  if (user.emailVerifiedAt) throw new AuthError('This email address is already verified.', 'already_verified');

  await dbc
    .update(authTokens)
    .set({ consumedAt: new Date() })
    .where(and(eq(authTokens.userId, userId), eq(authTokens.kind, 'verify'), isNull(authTokens.consumedAt)));

  const token = await issueToken(userId, 'verify', 24 * 60 * 60 * 1000);
  await sendEmail({ ...verificationEmail(user.displayName, token), to: user.email });
  await logSecurity('verification_email_sent', 'Verification email re-sent from settings', meta, userId);
}

async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  const conditions = [eq(sessions.userId, userId), isNull(sessions.revokedAt)];
  if (exceptSessionId) conditions.push(ne(sessions.id, exceptSessionId));
  await getSystemDb()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(...conditions));
}

export async function requestPasswordReset(email: string, meta: SessionMeta): Promise<void> {
  await systemDb();
  const normalized = normalizeEmail(email);
  const dbc = getSystemDb();
  const rows = await dbc
    .select({ id: users.id, email: users.email, emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);
  const user = rows[0];
  // Never reveal whether an address exists or is verified.
  if (!user || !user.emailVerifiedAt) return;
  const token = await issueToken(user.id, 'reset', 60 * 60 * 1000);
  await sendEmail({ ...resetEmail(token), to: user.email });
  await logSecurity('password_reset_requested', `Reset requested for ${normalized}`, meta, user.id);
}

export async function resetPassword(token: string, password: string, meta: SessionMeta): Promise<void> {
  await systemDb();
  const strength = checkPasswordStrength(password);
  if (!strength.ok) throw new AuthError(strength.message ?? 'Choose a stronger password.', 'password_weak');
  const userId = await consumeToken(token, 'reset');
  const passwordHash = await hashPassword(password);
  await getSystemDb().update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  await revokeUserSessions(userId);
  await logSecurity('password_reset_completed', 'Password reset completed', meta, userId);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  nextPassword: string,
  meta: SessionMeta,
  currentSessionId?: string
): Promise<void> {
  await systemDb();
  const dbc = getSystemDb();
  const rows = await dbc.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AuthError('Account not found.', 'not_found');
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new AuthError('Current password is incorrect.', 'credentials_invalid');
  const strength = checkPasswordStrength(nextPassword);
  if (!strength.ok) throw new AuthError(strength.message ?? 'Choose a stronger password.', 'password_weak');
  await dbc
    .update(users)
    .set({ passwordHash: await hashPassword(nextPassword), updatedAt: new Date() })
    .where(eq(users.id, userId));
  await revokeUserSessions(userId, currentSessionId);
  await logSecurity('password_changed', 'Password changed from account settings', meta, userId);
}

export function toSessionUser(user: typeof users.$inferSelect): SessionUser {
  return {
    id: user.id,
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
