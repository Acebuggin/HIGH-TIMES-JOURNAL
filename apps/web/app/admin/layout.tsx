import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { requireAdmin } from '@/lib/auth/session';
import { logoutAction } from '../(auth)/actions';
import { AdminNav } from '@/components/admin-nav';
import { BrandMark } from '@/components/brand';
import { Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="flex min-h-screen bg-[color:var(--color-canvas)]">
      <a
        href="#admin-main"
        className="sr-only z-[100] rounded-md bg-white px-3 py-2 text-sm text-black focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to admin content
      </a>

      <AdminNav />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="lg:hidden">
              <BrandMark size={23} />
            </span>
            <ShieldCheck size={15} className="hidden text-[color:var(--color-blue-300)] sm:block" />
            <span className="text-[11.5px] font-semibold tracking-[0.1em] text-[color:var(--color-ink)]">
              ADMINISTRATION
            </span>
            <Badge tone="warn">Owner only</Badge>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[color:var(--color-line)] px-2.5 text-[11px] text-[color:var(--color-muted)] transition-colors hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              <ArrowLeft size={12} /> Terminal
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-[11px] text-[color:var(--color-muted)] transition-colors hover:text-[color:var(--color-ink)]"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>

        <main id="admin-main" className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-20 pt-4 sm:px-5 lg:pb-6">
          <div className="mb-5 flex items-start gap-2.5 border-y border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] px-3 py-2.5">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[color:var(--color-blue-300)]" />
            <p className="text-[11px] leading-relaxed text-[color:var(--color-muted)]">
              Business and account metadata only. Customer trades, notes, strategies and screenshots are never
              queried here. Every privileged action is written to the audit log.
            </p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
