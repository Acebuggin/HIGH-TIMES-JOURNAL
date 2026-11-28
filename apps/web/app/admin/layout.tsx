import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getSessionUser } from '@/lib/auth/session';
import { logoutAction } from '../(auth)/actions';
import { Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/ops', label: 'Operations' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/dashboard');
  // Mandatory second factor: the owner console never renders without TOTP.
  if (!user.mfaEnabled) redirect('/settings?section=security&mfa=required');

  return (
    <div className="min-h-screen bg-[#04060b]">
      <header className="border-b border-[color:var(--color-line-soft)] bg-[#060910]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-3">
            <ShieldCheck size={16} className="text-[color:var(--color-blue-400)]" />
            <span className="text-[12px] font-semibold tracking-[0.14em] text-white">ADMIN</span>
            <Badge tone="warn">Owner only</Badge>
          </div>
          <nav className="flex items-center gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-1.5 text-[11.5px] text-[color:var(--color-muted)] hover:bg-white/[0.05] hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-1 text-[11.5px] text-[color:var(--color-muted)] hover:text-white">
              <ArrowLeft size={12} /> Terminal
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="text-[11.5px] text-[color:var(--color-muted)] hover:text-white">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-6">
        <p className="mb-5 rounded-xl border border-[color:var(--color-line-soft)] bg-white/[0.02] px-4 py-2.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
          This console shows business and account metadata only. Customer trade content, notes, strategies and
          screenshots are never queried here. Every privileged action is written to the audit log.
        </p>
        {children}
      </main>
    </div>
  );
}
