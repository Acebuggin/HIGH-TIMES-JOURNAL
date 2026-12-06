import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button, Card, Field, Input, Notice } from '@/components/ui';
import { OAuthButtons } from '@/components/auth/oauth-buttons';
import { getSessionUser } from '@/lib/auth/session';
import { registerAction } from '../actions';

export const metadata: Metadata = { title: 'Create your account' };

const ERRORS: Record<string, string> = {
  email_taken: 'An account with that email already exists. Try signing in instead.',
  email_invalid: 'Enter a valid email address.',
  password_weak: 'Use at least 10 characters with at least one letter and one number.',
  rate: 'Too many accounts created from this connection. Try again later.',
  invalid: 'Check your email and password.',
  oauth_failed: 'Social sign-up could not be completed. Please try again.',
  oauth_unconfigured: 'Social sign-up is ready once provider client credentials are added to your environment.',
  unexpected: 'Something went wrong. Please try again.',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; plan?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (user) redirect('/dashboard');
  const params = await searchParams;
  const message = params.error ? ERRORS[params.error] ?? ERRORS.unexpected : null;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-blue-300)]">
        14-day trial
      </p>
      <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Create your account</h1>
      <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
        Start with 14 days of full access — no card required. After that it is $5/month or $35/year.
      </p>

      {params.plan ? (
        <div className="mt-4">
          <Notice tone="info">Selected plan: {params.plan === 'annual' ? 'Annual — $35/year' : 'Monthly — $5/month'}. You can pay after creating the account.</Notice>
        </div>
      ) : null}
      {message ? (
        <div className="mt-4">
          <Notice tone="danger">{message}</Notice>
        </div>
      ) : null}

      <OAuthButtons mode="register" />

      <form action={registerAction} className="mt-3 space-y-4">
        <Field label="Name" htmlFor="displayName" hint="optional">
          <Input id="displayName" name="displayName" autoComplete="name" maxLength={80} placeholder="How should we address you?" />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field label="Password" htmlFor="password" hint="10+ characters">
          <Input id="password" name="password" type="password" required autoComplete="new-password" placeholder="At least 10 characters" />
        </Field>
        <Button type="submit" className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-4 text-[11px] leading-relaxed text-[color:var(--color-muted-dim)]">
        By creating an account you agree to the{' '}
        <Link href="/legal/terms" className="text-[color:var(--color-muted)] underline hover:text-[color:var(--color-ink)]">
          terms of service
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" className="text-[color:var(--color-muted)] underline hover:text-[color:var(--color-ink)]">
          privacy policy
        </Link>
        . A verification email is sent to the address you enter.
      </p>

      <p className="mt-4 text-center text-[12px] text-[color:var(--color-muted)]">
        Already have an account?{' '}
        <Link href="/login" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
