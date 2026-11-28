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
import { destroyCurrentSession, getSessionUser } from '@/lib/auth/session';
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
  try {
    await loginUser(parsed.data.email, parsed.data.password, meta);
  } catch (error) {
    failure = codeOf(error);
  }
  if (failure) redirect(`/login?error=${failure}`);

  const next = String(formData.get('next') ?? '');
  redirect(next.startsWith('/') ? next : '/dashboard');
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
