import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Button, Card, Field, Input, Notice } from '@/components/ui';
import { getSessionUser } from '@/lib/auth/session';
import { readPendingMfa } from '@/lib/auth/mfa';
import { verifyMfaAction } from '@/app/(auth)/actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Two-factor verification' };

const ERRORS: Record<string, string> = {
  invalid: 'That code is not valid. Check the authenticator app and try again.',
  replayed: 'That code was already used. Wait for the next one.',
  rate: 'Too many attempts. Wait a few minutes and try again.',
};

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (user) redirect('/dashboard');
  const pending = await readPendingMfa();
  if (!pending) redirect('/login?error=mfa_expired');

  const params = await searchParams;
  const message = params.error ? ERRORS[params.error] ?? ERRORS.invalid : null;
  const next = params.next && params.next.startsWith('/') ? params.next : '/dashboard';

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center gap-2 text-[color:var(--color-blue-300)]">
        <ShieldCheck size={16} />
        <span className="text-[10.5px] uppercase tracking-[0.14em]">Two-factor authentication</span>
      </div>
      <h1 className="mt-2 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Enter your code</h1>
      <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
        Open your authenticator app and enter the current six-digit code, or use one of your recovery codes.
      </p>

      {message ? (
        <div className="mt-4">
          <Notice tone="danger">{message}</Notice>
        </div>
      ) : null}

      <form action={verifyMfaAction} className="mt-5 space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Authentication code" htmlFor="code" hint="6 digits or a recovery code">
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={32}
            placeholder="123456"
            className="text-center font-mono text-lg tracking-[0.3em]"
          />
        </Field>
        <Button type="submit" className="w-full">
          Verify and sign in
        </Button>
      </form>

      <p className="mt-4 text-center text-[11px] text-[color:var(--color-muted-dim)]">
        Lost your device? Enter a recovery code above. Each code works once.{' '}
        <Link href="/login" className="text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
          Start over
        </Link>
      </p>
    </Card>
  );
}
