import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Card, Notice } from '@/components/ui';
import { verifyEmailAction } from '../actions';

export const metadata: Metadata = { title: 'Verify your email' };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-blue-300)]">
        Account security
      </p>
      <h1 className="mt-1 text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Verify your email</h1>

      {params.error ? (
        <div className="mt-4">
          <Notice tone="danger" title="Link not valid">
            This verification link is invalid, already used, or older than 24 hours. Sign in and request a new
            one from Settings.
          </Notice>
        </div>
      ) : params.token ? (
        <>
          <p className="mt-2 text-[13px] text-[color:var(--color-muted)]">
            Confirm this address to finish setting up your account.
          </p>
          <form action={verifyEmailAction} className="mt-5">
            <input type="hidden" name="token" value={params.token} />
            <Button type="submit" className="w-full">
              Confirm email address
            </Button>
          </form>
        </>
      ) : (
        <>
          <p className="mt-2 text-[13px] text-[color:var(--color-muted)]">
            Open the link from your verification email. If it has expired, sign in and request a new one from
            Settings.
          </p>
          <div className="mt-5">
            <Link href="/login" className="text-[13px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
              Go to sign in
            </Link>
          </div>
        </>
      )}
    </Card>
  );
}
