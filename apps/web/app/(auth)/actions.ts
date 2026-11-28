'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { loginSchema, registerSchema, resetSchema, forgotSchema } from '@htt/validation';
import {
  AuthError,
  changePassword,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from '@/lib/auth/account';
import { createSession, destroyCurrentSession, getSessionUser } from '@/lib/auth/session';
import { clearPendingMfa, readPendingMfa, setPendingMfa, verifyMfaLogin, clearRecoveryCodesCookie } from '@/lib/auth/mfa';
import { audit } from '@/lib/audit';
import { clientIp, rateLimit } from '@/lib/rate-limit';

async function requestMeta() {
  const headerList = await headers();
  return {
    userAgent: headerList.get('user-agent') ?? '',
    ip: clientIp(headerList),
  };
}

function codeOf(error: unknown): string {
  if (error instanceof AuthError) return error.code;
  return 'unexpected';
}

export async function loginAction(formData: FormData): Promise<void> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email') ?? '',
    password: formData.get('password') ?? '',
  });
  if (!parsed.success) redirect('/login?error=invalid');

  const meta = await requestMeta();
  const limit = await rateLimit(`login:${meta.ip}`, 20, 15 * 60);
  if (!limit.allowed) redirect('/login?error=rate');

  let failure: string | null = null;
  let mfaRequired = false;
  let userId = '';
  try {
    const result = await loginUser(parsed.data.email, parsed.data.password, meta);
    mfaRequired = result.mfaRequired;
    userId = result.user.id;
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/login?error=${failure}`);

  const next = String(formData.get('next') ?? '');
  const destination = next.startsWith('/') ? next : '/dashboard';

  if (mfaRequired) {
    await setPendingMfa(userId);
    redirect(`/login/mfa?next=${encodeURIComponent(destination)}`);
  }

  redirect(destination);
}

/**
 * Second factor step. Rate limited per IP and per account, and only reachable
 * with the short-lived cookie issued after a correct password.
 */
export async function verifyMfaAction(formData: FormData): Promise<void> {
  const next = String(formData.get('next') ?? '');
  const destination = next.startsWith('/') ? next : '/dashboard';
  const meta = await requestMeta();

  const ipLimit = await rateLimit(`mfa:${meta.ip}`, 15, 10 * 60);
  if (!ipLimit.allowed) redirect('/login/mfa?error=rate');

  const pendingUserId = await readPendingMfa();
  if (!pendingUserId) redirect('/login?error=mfa_expired');

  const userLimit = await rateLimit(`mfa:user:${pendingUserId}`, 5, 10 * 60);
  if (!userLimit.allowed) redirect(`/login/mfa?error=rate&next=${encodeURIComponent(destination)}`);

  const code = String(formData.get('code') ?? '').trim();
  if (!code) redirect(`/login/mfa?error=invalid&next=${encodeURIComponent(destination)}`);

  const result = await verifyMfaLogin(pendingUserId, code);
  if (!result.ok) {
    redirect(`/login/mfa?error=${result.reason === 'replayed' ? 'replayed' : 'invalid'}&next=${encodeURIComponent(destination)}`);
  }

  await clearPendingMfa();
  await clearRecoveryCodesCookie();
  await createSession(pendingUserId, meta);
  await audit({
    actorId: pendingUserId,
    actorRole: 'customer',
    action: 'auth.mfa_verified',
    targetType: 'user',
    targetId: pendingUserId,
    ip: meta.ip,
    metadata: { recovery: result.usedRecovery },
  });

  if (result.usedRecovery) redirect('/settings?section=security&mfa=reset');
  redirect(destination);
}

export async function registerAction(formData: FormData): Promise<void> {
  const parsed = registerSchema.safeParse({
    email: formData.get('email') ?? '',
    password: formData.get('password') ?? '',
    displayName: formData.get('displayName') ?? '',
  });
  if (!parsed.success) redirect('/register?error=invalid');

  const meta = await requestMeta();
  const limit = await rateLimit(`register:${meta.ip}`, 6, 60 * 60);
  if (!limit.allowed) redirect('/register?error=rate');

  let failure: string | null = null;
  try {
    await registerUser(parsed.data, meta);
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/register?error=${failure}`);

  redirect('/dashboard?welcome=1');
}

export async function forgotAction(formData: FormData): Promise<void> {
  const parsed = forgotSchema.safeParse({ email: formData.get('email') ?? '' });
  if (!parsed.success) redirect('/forgot-password?error=invalid');

  const meta = await requestMeta();
  const limit = await rateLimit(`forgot:${meta.ip}`, 5, 60 * 60);
  if (!limit.allowed) redirect('/forgot-password?error=rate');

  await requestPasswordReset(parsed.data.email, meta).catch(() => undefined);
  redirect('/forgot-password?sent=1');
}

export async function resetAction(formData: FormData): Promise<void> {
  const parsed = resetSchema.safeParse({
    token: formData.get('token') ?? '',
    password: formData.get('password') ?? '',
  });
  if (!parsed.success) redirect('/forgot-password?error=invalid');

  const meta = await requestMeta();
  let failure: string | null = null;
  try {
    await resetPassword(parsed.data.token, parsed.data.password, meta);
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/reset-password?token=${encodeURIComponent(parsed.data.token)}&error=${failure}`);

  redirect('/login?reset=1');
}

export async function verifyEmailAction(formData: FormData): Promise<void> {
  const token = String(formData.get('token') ?? '');
  if (!token) redirect('/verify-email?error=token_invalid');
  let failure: string | null = null;
  try {
    await verifyEmail(token);
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/verify-email?error=${failure}`);
  redirect('/dashboard?verified=1');
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  await clearPendingMfa();
  await clearRecoveryCodesCookie();
  redirect('/');
}

export async function changePasswordAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const current = String(formData.get('currentPassword') ?? '');
  const next = String(formData.get('newPassword') ?? '');
  const meta = await requestMeta();
  let failure: string | null = null;
  try {
    await changePassword(user.id, current, next, meta);
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/settings?section=security&error=${failure}`);
  redirect('/settings?section=security&updated=password');
}
