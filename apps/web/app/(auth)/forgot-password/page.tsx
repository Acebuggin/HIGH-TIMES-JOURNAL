import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Card, Field, Input, Notice } from '@/components/ui';
import { forgotAction } from '../actions';

export const metadata: Metadata = { title: 'Password recovery' };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-blue-300)]">
        Account recovery
      </p>
      <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Reset your password</h1>
      <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
        Enter the email on your account and we will send a reset link that expires in 60 minutes.
      </p>

      {params.sent ? (
        <div className="mt-4">
          <Notice tone="success" title="Check your inbox">
            If an account exists for that address, a reset link has been sent. Delivery to the local development
            outbox is recorded in <span className="font-mono">.data/outbox/emails.log</span> when no email provider
            is configured.
          </Notice>
        </div>
      ) : null}
      {params.error === 'rate' ? (
        <div className="mt-4">
          <Notice tone="warn">Too many requests. Try again in a little while.</Notice>
        </div>
      ) : null}
      {params.error === 'invalid' ? (
        <div className="mt-4">
          <Notice tone="danger">Enter a valid email address.</Notice>
        </div>
      ) : null}

      <form action={forgotAction} className="mt-5 space-y-4">
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Button type="submit" className="w-full">
          Send reset link
        </Button>
      </form>

      <p className="mt-4 text-center text-[12px] text-[color:var(--color-muted)]">
        <Link href="/login" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}
