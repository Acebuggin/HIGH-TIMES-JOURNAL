import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button, Card, Field, Input, Notice } from '@/components/ui';
import { OAuthButtons } from '@/components/auth/oauth-buttons';
import { getSessionUser } from '@/lib/auth/session';
import { loginAction } from '../actions';

export const metadata: Metadata = { title: 'Log in' };

const ERRORS: Record<string, string> = {
  credentials_invalid: 'Email or password is incorrect.',
  account_suspended: 'This account is suspended. Contact support to restore access.',
  account_closed: 'This account has been closed.',
  rate: 'Too many attempts. Wait a few minutes and try again.',
  mfa_expired: 'Your verification window expired. Sign in again.',
  invalid: 'Enter your email address and password.',
  oauth_failed: 'Social sign-in could not be completed. Please try again.',
  oauth_unconfigured: 'Social sign-in is ready once provider client credentials are added to your environment.',
  unexpected: 'Something went wrong. Please try again.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; reset?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (user) redirect('/dashboard');
  const params = await searchParams;
  const message = params.error ? ERRORS[params.error] ?? ERRORS.unexpected : null;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-blue-300)]">
        Member access
      </p>
      <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Sign in</h1>
      <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
        Your journal, accounts and screenshots are waiting.
      </p>

      {params.reset ? (
        <div className="mt-4">
          <Notice tone="success">Password updated. Sign in with your new password.</Notice>
        </div>
      ) : null}
      {message ? (
        <div className="mt-4">
          <Notice tone="danger">{message}</Notice>
        </div>
      ) : null}

      <OAuthButtons mode="login" />

      <form action={loginAction} className="mt-3 space-y-4">
        <input type="hidden" name="next" value={params.next ?? ''} />
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" name="password" type="password" required autoComplete="current-password" placeholder="••••••••••" />
        </Field>
        <Button type="submit" className="w-full">
          Sign in
        </Button>
      </form>

      <div className="mt-4 flex items-center justify-between text-[12px]">
        <Link href="/forgot-password" className="text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
          Forgot your password?
        </Link>
        <Link href="/register" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Create an account
        </Link>
      </div>
    </Card>
  );
}
