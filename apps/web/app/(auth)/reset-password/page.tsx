import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button, Card, Field, Input, Notice } from '@/components/ui';
import { resetAction } from '../actions';

export const metadata: Metadata = { title: 'Choose a new password' };

const ERRORS: Record<string, string> = {
  token_invalid: 'This reset link is invalid or has expired. Request a new one.',
  password_weak: 'Use at least 10 characters with at least one letter and one number.',
  invalid: 'This link is invalid.',
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  if (!params.token) redirect('/forgot-password?error=invalid');
  const message = params.error ? ERRORS[params.error] ?? ERRORS.invalid : null;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-blue-300)]">
        Account recovery
      </p>
      <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Choose a new password</h1>
      <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
        After saving, every existing session stays signed in — revoke any you do not recognise from Settings.
      </p>

      {message ? (
        <div className="mt-4">
          <Notice tone="danger">{message}</Notice>
        </div>
      ) : null}

      <form action={resetAction} className="mt-5 space-y-4">
        <input type="hidden" name="token" value={params.token} />
        <Field label="New password" htmlFor="password" hint="10+ characters">
          <Input id="password" name="password" type="password" required autoComplete="new-password" />
        </Field>
        <Button type="submit" className="w-full">
          Save new password
        </Button>
      </form>

      <p className="mt-4 text-center text-[12px] text-[color:var(--color-muted)]">
        <Link href="/forgot-password" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Request another link
        </Link>
      </p>
    </Card>
  );
}
