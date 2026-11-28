'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  ChevronLeft,
  ClipboardList,
  CreditCard,
  Gauge,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Notebook,
  Settings,
  ShieldCheck,
  Target,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { cn, initials } from '@/lib/utils';

const GROUPS = [
  {
    label: 'Command',
    items: [
      { href: '/dashboard', label: 'Command Center', icon: LayoutDashboard },
      { href: '/calendar', label: 'Trading Calendar', icon: CalendarDays },
      { href: '/ledger', label: 'Trade Ledger', icon: ClipboardList },
    ],
  },
  {
    label: 'Analysis',
    items: [
      { href: '/analytics', label: 'Performance Lab', icon: Gauge },
      { href: '/review', label: 'Review Room', icon: Target },
    ],
  },
  {
    label: 'Records',
    items: [
      { href: '/vault', label: 'Trade Vault', icon: Camera },
      { href: '/accounts', label: 'Account Center', icon: Wallet },
      { href: '/playbook', label: 'Strategy Playbook', icon: BookOpen },
      { href: '/notebook', label: 'Notebook', icon: Notebook },
    ],
  },
  {
    label: 'Data',
    items: [
      { href: '/import', label: 'Import Center', icon: Upload },
      { href: '/backtest', label: 'Backtesting', icon: History },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/billing', label: 'Billing', icon: CreditCard },
      { href: '/sessions', label: 'Active sessions', icon: ShieldCheck },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export interface ShellUser {
  displayName: string;
  email: string;
  role: 'customer' | 'admin';
  emailVerified: boolean;
}

export function TerminalShell({
  user,
  readOnly,
  readOnlyMessage,
  children,
  logout,
}: {
  user: ShellUser;
  readOnly: boolean;
  readOnlyMessage?: string;
  children: React.ReactNode;
  logout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
      {GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed ? (
            <p className="mb-1.5 px-2.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted-dim)]">
              {group.label}
            </p>
          ) : null}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={item.label}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
                      active
                        ? 'bg-[color:var(--color-blue-500)]/[0.12] text-white'
                        : 'text-[color:var(--color-muted)] hover:bg-white/[0.04] hover:text-white',
                      collapsed && 'justify-center px-0'
                    )}
                  >
                    <item.icon size={15} className={active ? 'text-[color:var(--color-blue-400)]' : ''} />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#04060b]">
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[color:var(--color-line-soft)] bg-[#060910] transition-[width] lg:flex',
          collapsed ? 'w-[64px]' : 'w-[236px]'
        )}
      >
        <div className={cn('flex h-14 items-center gap-2 border-b border-[color:var(--color-line-soft)] px-3', collapsed && 'justify-center px-0')}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[color:var(--color-blue-500)] text-[11px] font-bold text-white">
              HT
            </span>
            {!collapsed ? (
              <span className="text-[11px] font-semibold tracking-[0.14em] text-white">HIGH TIMES</span>
            ) : null}
          </Link>
        </div>

        {nav}

        <div className="border-t border-[color:var(--color-line-soft)] p-2">
          <div className={cn('flex items-center gap-2 rounded-lg px-2 py-2', collapsed && 'justify-center px-0')}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[10px] font-semibold text-white">
              {initials(user.displayName, user.email)}
            </span>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11.5px] font-medium text-white">{user.displayName || user.email}</p>
                <p className="truncate text-[10px] text-[color:var(--color-muted-dim)]">
                  {user.role === 'admin' ? 'Administrator' : 'Member'}
                </p>
              </div>
            ) : null}
          </div>
          <form action={logout}>
            <button
              type="submit"
              className={cn(
                'mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[11.5px] text-[color:var(--color-muted)] hover:bg-white/[0.04] hover:text-white',
                collapsed && 'justify-center px-0'
              )}
            >
              <LogOut size={14} />
              {!collapsed ? 'Sign out' : null}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className={cn(
              'mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[11.5px] text-[color:var(--color-muted-dim)] hover:text-white',
              collapsed && 'justify-center px-0'
            )}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            <ChevronLeft size={14} className={cn('transition-transform', collapsed && 'rotate-180')} />
            {!collapsed ? 'Collapse' : null}
          </button>
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="relative flex h-full w-[260px] flex-col border-r border-[color:var(--color-line)] bg-[#060910]">
            <div className="flex h-14 items-center justify-between border-b border-[color:var(--color-line-soft)] px-4">
              <span className="text-[11px] font-semibold tracking-[0.14em] text-white">HIGH TIMES</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
                <X size={16} className="text-[color:var(--color-muted)]" />
              </button>
            </div>
            {nav}
            <div className="border-t border-[color:var(--color-line-soft)] p-3">
              <form action={logout}>
                <button type="submit" className="flex items-center gap-2 text-[12px] text-[color:var(--color-muted)]">
                  <LogOut size={14} /> Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[color:var(--color-line-soft)] bg-[#04060b]/90 px-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[color:var(--color-line)] text-[color:var(--color-muted)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={16} />
            </button>
            <div className="flex items-center gap-2 text-[11px] text-[color:var(--color-muted-dim)]">
              <span className="hidden sm:inline">Terminal</span>
              <span className="hidden sm:inline">/</span>
              <span className="text-white">
                {GROUPS.flatMap((group) => group.items).find((item) => pathname.startsWith(item.href))?.label ??
                  'Command Center'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'admin' ? (
              <Link
                href="/admin"
                className="hidden rounded-lg border border-[color:var(--color-line)] px-2.5 py-1.5 text-[11px] text-[color:var(--color-muted)] hover:text-white sm:block"
              >
                Admin
              </Link>
            ) : null}
            {!user.emailVerified ? (
              <span className="hidden rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-[10px] text-amber-200 sm:block">
                Email unverified
              </span>
            ) : null}
            <Link
              href="/ledger?new=1"
              className="rounded-lg bg-[color:var(--color-blue-500)] px-3 py-1.5 text-[11.5px] font-medium text-white hover:bg-[color:var(--color-blue-400)]"
            >
              New trade
            </Link>
          </div>
        </header>

        {readOnly ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-amber-400/[0.07] px-4 py-2">
            <p className="text-[11.5px] text-amber-200">
              {readOnlyMessage ?? 'Your journal is read-only. Existing records and exports remain available.'}
            </p>
            <Link href="/pricing" className="text-[11.5px] font-medium text-amber-100 underline hover:text-white">
              View membership
            </Link>
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
