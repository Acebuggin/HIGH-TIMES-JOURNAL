'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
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
import { BrandMark } from '@/components/brand';
import { ThemeToggle, useTheme } from '@/components/theme-provider';
import '@/components/design/spatial-materials.css';
import { SpatialArtwork } from '@/components/design/spatial-artwork';
import {
  DEFAULT_PERSONALIZATION,
} from '@/components/design/spatial-customize-menu';
import { cn, initials } from '@/lib/utils';

type NavItem = { href: string; label: string; icon: LucideIcon };
type Section = { id: string; label: string; icon: LucideIcon; items: NavItem[] };

const SECTIONS: Section[] = [
  {
    id: 'command',
    label: 'Journal',
    icon: LayoutDashboard,
    items: [
      { href: '/dashboard', label: 'Journal', icon: LayoutDashboard },
      { href: '/calendar', label: 'Calendar', icon: CalendarDays },
      { href: '/ledger', label: 'Trades', icon: ClipboardList },
      { href: '/vault', label: 'Trade Vault', icon: Camera },
    ],
  },
  {
    id: 'analysis',
    label: 'Analysis',
    icon: Gauge,
    items: [
      { href: '/review', label: 'Review Room', icon: Target },
      { href: '/playbook', label: 'Playbook', icon: BookOpen },
      { href: '/notebook', label: 'Notebook', icon: Notebook },
      { href: '/economic-calendar', label: 'Economic Calendar', icon: CalendarDays },
      { href: '/backtest', label: 'Backtesting', icon: History },
    ],
  },
  {
    id: 'account',
    label: 'Accounts & Settings',
    icon: Settings,
    items: [
      { href: '/accounts', label: 'Accounts', icon: Wallet },
      { href: '/import', label: 'Import', icon: Upload },
      { href: '/settings', label: 'Settings', icon: Settings },
      { href: '/billing', label: 'Billing', icon: CreditCard },
      { href: '/sessions', label: 'Active sessions', icon: ShieldCheck },
    ],
  },
];

type SectionId = Section['id'];

export interface ShellUser {
  displayName: string;
  email: string;
  role: 'customer' | 'admin';
  emailVerified: boolean;
}

function activeSection(pathname: string): Section {
  return (
    SECTIONS.find((section) =>
      section.items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    ) ?? SECTIONS[0]
  );
}

function NavItems({
  items,
  pathname,
  onNavigate,
}: {
  items: Section['items'];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[12.5px] transition-colors',
                active
                  ? 'bg-[color:var(--color-line-soft)] text-[color:var(--color-ink)]'
                  : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
              )}
            >
              {active ? (
                <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
              ) : null}
              <item.icon
                size={14}
                className={active ? 'text-[color:var(--color-blue-300)]' : 'text-[color:var(--color-muted-dim)]'}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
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
  const current = activeSection(pathname);
  const [openSectionId, setOpenSectionId] = useState<SectionId>(current.id);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const mobileDialogRef = useRef<HTMLDivElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpenSectionId(current.id);
  }, [current.id]);

  useEffect(() => {
    setSidebarOpen(localStorage.getItem('htt.sidebar') !== 'closed');
  }, []);

  useEffect(() => {
    localStorage.setItem('htt.sidebar', sidebarOpen ? 'open' : 'closed');
  }, [sidebarOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const dialog = mobileDialogRef.current;
    mobileCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      mobileTriggerRef.current?.focus();
    };
  }, [mobileOpen]);

  const openSection = SECTIONS.find((section) => section.id === openSectionId) ?? current;
  const { theme, personalization } = useTheme();
  const isDark = theme === 'midnight';
  const isCustomized =
    personalization.presetId !== 'silver-glacier' ||
    personalization.blurPx !== DEFAULT_PERSONALIZATION.blurPx ||
    personalization.glassOpacityPct !== DEFAULT_PERSONALIZATION.glassOpacityPct ||
    personalization.cornerRadiusPx !== DEFAULT_PERSONALIZATION.cornerRadiusPx;

  return (
    <div
      className={cn(
        'spatial-lab-root relative z-0 flex min-h-screen',
        isDark && 'dark',
      )}
      data-concept={personalization.concept}
      data-dark={isDark ? 'true' : 'false'}
      data-customized={isCustomized ? 'true' : 'false'}
    >
      <SpatialArtwork
        concept={personalization.concept}
        dark={isDark}
        backdropTint={personalization.backdropTint}
      />
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-md bg-white px-3 py-2 text-sm text-black focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      {/* Primary icon rail */}
      <nav
        aria-label="Primary navigation"
        className="sticky top-0 z-30 hidden h-screen w-[52px] shrink-0 flex-col items-center border-r border-[color:var(--color-line)] bg-[color:var(--color-rail)] backdrop-blur-xl lg:flex"
      >
        <Link href="/dashboard" aria-label="HIGH TIMES TRADINGS dashboard" className="grid h-14 w-full place-items-center">
          <BrandMark size={27} />
        </Link>

        <div className="mt-1 flex flex-col items-center gap-1.5">
          {SECTIONS.map((section) => {
            const selected = openSection.id === section.id;
            const containsCurrent = current.id === section.id;
            return (
              <button
                key={section.id}
                type="button"
                title={section.label}
                aria-label={section.label}
                aria-expanded={selected}
                aria-controls="contextual-sidebar"
                onClick={() => {
                  setOpenSectionId(section.id);
                  setSidebarOpen(true);
                }}
                className={cn(
                  'relative grid h-9 w-9 place-items-center rounded-md transition-colors',
                  selected
                    ? 'bg-[color:var(--color-line-soft)] text-[color:var(--color-ink)]'
                    : 'text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                )}
              >
                {selected ? (
                  <span className="absolute -left-[7px] h-5 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                ) : containsCurrent ? (
                  <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]" />
                ) : null}
                <section.icon size={17} />
              </button>
            );
          })}
        </div>

        <div className="mt-auto flex flex-col items-center gap-2 pb-3">
          {user.role === 'admin' ? (
            <Link
              href="/admin"
              aria-label="Owner administration"
              title="Owner administration"
              className="grid h-8 w-8 place-items-center rounded-md text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
            >
              <ShieldCheck size={15} />
            </Link>
          ) : null}
          <span
            title={user.displayName || user.email}
            className="grid h-7 w-7 place-items-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[9.5px] font-semibold text-[color:var(--color-ink)]"
          >
            {initials(user.displayName, user.email)}
          </span>
        </div>
      </nav>

      {/* Contextual sidebar */}
      <aside
        id="contextual-sidebar"
        className={cn(
          'sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-r border-[color:var(--color-line)] bg-[color:var(--color-sidebar)] backdrop-blur-xl transition-[width] duration-150 lg:flex',
          sidebarOpen ? 'w-[232px] min-w-[232px]' : 'w-0 overflow-hidden border-r-0'
        )}
        aria-label={`${openSection.label} navigation`}
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen || undefined}
      >
        <div className="flex h-14 items-center justify-between border-b border-[color:var(--color-line-soft)] px-3">
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold text-[color:var(--color-ink)]">{openSection.label}</p>
            <p className="mt-0.5 text-[10px] text-[color:var(--color-muted-dim)]">Trading workspace</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Collapse contextual sidebar"
            className="grid h-7 w-7 place-items-center rounded-md text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
          >
            <ChevronLeft size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-3">
          <Link
            href="/ledger?new=1"
            style={{ backgroundColor: personalization.accentColor }}
            className="mb-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold text-white shadow-xs transition hover:opacity-95"
          >
            + Log a trade
          </Link>
          <NavItems items={openSection.items} pathname={pathname} />
        </div>

        <div className="border-t border-[color:var(--color-line-soft)] p-2.5">
          <div className="mb-2 flex items-center gap-2 rounded-md px-1 py-1">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[color:var(--color-line-soft)] text-[9.5px] font-semibold text-[color:var(--color-ink)]">
              {initials(user.displayName, user.email)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-[color:var(--color-ink)]">{user.displayName || user.email}</p>
              <p className="truncate text-[10px] text-[color:var(--color-muted-dim)]">
                {user.role === 'admin' ? 'Administrator' : 'Member'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFeedbackSent(false);
              setFeedbackOpen(true);
            }}
            className="mb-1 flex h-7 w-full items-center gap-2 rounded-md px-2 text-[11px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
          >
            <Notebook size={13} /> Report feedback
          </button>
          <form action={logout}>
            <button
              type="submit"
              className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-[11px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
            >
              <LogOut size={13} /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {mobileOpen ? (
        <div
          ref={mobileDialogRef}
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden />
          <div className="relative flex h-full w-[280px] flex-col border-r border-[color:var(--color-line)] bg-[color:var(--color-sidebar)] backdrop-blur-xl">
            <div className="flex h-14 items-center justify-between border-b border-[color:var(--color-line-soft)] px-4">
              <span className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-[color:var(--color-ink)]">
                <BrandMark size={24} /> HIGH TIMES
              </span>
              <button
                ref={mobileCloseRef}
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="grid h-8 w-8 place-items-center text-[color:var(--color-muted)]"
              >
                <X size={16} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="All sections">
              {SECTIONS.map((section) => (
                <div key={section.id} className="mb-4">
                  <p className="mb-1 px-2 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted-dim)]">
                    {section.label}
                  </p>
                  <NavItems items={section.items} pathname={pathname} onNavigate={() => setMobileOpen(false)} />
                </div>
              ))}
            </nav>
            <div className="flex items-center justify-between gap-2 border-t border-[color:var(--color-line-soft)] p-3">
              <button
            type="button"
            onClick={() => {
              setFeedbackSent(false);
              setFeedbackOpen(true);
            }}
            className="mb-1 flex h-7 w-full items-center gap-2 rounded-md px-2 text-[11px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
          >
            <Notebook size={13} /> Report feedback
          </button>
          <form action={logout}>
                <button
                  type="submit"
                  className="flex items-center gap-2 text-[12px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
                >
                  <LogOut size={14} /> Sign out
                </button>
              </form>
              <ThemeToggle />
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[color:var(--color-line)] bg-[color:var(--color-rail)] px-4 backdrop-blur-xl sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              ref={mobileTriggerRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[color:var(--color-line)] text-[color:var(--color-muted)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={16} />
            </button>
            {!sidebarOpen ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Expand contextual sidebar"
                className="hidden h-7 w-7 place-items-center rounded-md text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)] lg:grid"
              >
                <Menu size={15} />
              </button>
            ) : null}
            <div className="flex min-w-0 items-center gap-2 text-[11px] text-[color:var(--color-muted-dim)]">
              <span className="hidden sm:inline">{openSection.label}</span>
              <span className="hidden sm:inline">/</span>
              <span className="truncate font-medium text-[color:var(--color-ink)]">
                {[...SECTIONS.flatMap((section) => section.items)]
                  .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
                  .sort((a, b) => b.href.length - a.href.length)[0]?.label ?? 'Journal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'admin' ? (
              <Link
                href="/admin"
                className="hidden h-8 items-center rounded-md border border-[color:var(--color-line)] px-2.5 text-[11px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)] sm:inline-flex"
              >
                Admin
              </Link>
            ) : null}
            {!user.emailVerified ? (
              <span className="hidden h-8 items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 text-[10.5px] text-amber-600 sm:inline-flex">
                Email unverified
              </span>
            ) : null}
            <Link
              href="/ledger?new=1"
              style={{ backgroundColor: personalization.accentColor }}
              className="inline-flex h-8 items-center rounded-xl px-3 text-[11.5px] font-semibold text-white transition-opacity hover:opacity-95"
            >
              Log a trade
            </Link>
          </div>
        </header>

        {readOnly ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2">
            <p className="text-[11.5px] text-[color:var(--color-ink)]">
              {readOnlyMessage ?? 'Your journal is read-only. Existing records and exports remain available.'}
            </p>
            <Link href="/pricing" className="text-[11.5px] font-medium text-[color:var(--color-blue-400)] underline hover:text-[color:var(--color-ink)]">
              View membership
            </Link>
          </div>
        ) : null}

        <main id="main-content" className="min-w-0 flex-1 overflow-x-hidden px-4 py-5 sm:px-5 md:pb-24 lg:px-6">
          <div className="mx-auto w-full min-w-0 max-w-[1480px]">{children}</div>
        </main>
      </div>

      {/* Floating Application Dock (collapsed to a corner launcher by default so it never blocks calendar/table clicks) */}
      <div className="fixed right-4 bottom-4 z-30 hidden items-center gap-2 md:flex">
        {dockOpen ? (
          <nav
            aria-label="Application dock"
            className="surface flex items-center gap-1 rounded-full px-2.5 py-1.5 shadow-xl"
          >
            {[
              { href: '/dashboard', label: 'Command Center', icon: LayoutDashboard },
              { href: '/calendar', label: 'Calendar', icon: CalendarDays },
              { href: '/ledger', label: 'Ledger', icon: ClipboardList },
              { href: '/economic-calendar', label: 'Economic Calendar', icon: CalendarDays },
              { href: '/vault', label: 'Vault', icon: Camera },
              { href: '/accounts', label: 'Accounts', icon: Wallet },
              { href: '/playbook', label: 'Playbook', icon: BookOpen },
              { href: '/review', label: 'Review', icon: Target },
              { href: '/import', label: 'Import', icon: Upload },
              { href: '/settings', label: 'Settings', icon: Settings },
            ].map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative grid h-9 w-9 place-items-center rounded-full transition-all duration-150 focus-ring',
                    active
                      ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-blue-400)]'
                      : 'text-[color:var(--color-muted)] hover:-translate-y-0.5 hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  <item.icon size={17} />
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        ) : null}
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          aria-label={dockOpen ? 'Hide quick dock' : 'Open quick dock'}
          className="surface inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium text-[color:var(--color-ink-soft)] shadow-lg transition hover:text-[color:var(--color-ink)] focus-ring"
        >
          {dockOpen ? <X size={14} /> : <LayoutDashboard size={14} />}
          <span>{dockOpen ? 'Close' : 'Dock'}</span>
        </button>
      </div>

      {feedbackOpen ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-label="Report feedback"
            className="surface w-full max-w-md rounded-2xl p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">Report feedback</h2>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                aria-label="Close feedback"
                className="rounded-lg p-1 text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
              A bug, an idea, or something that felt off — note it here.
            </p>
            {feedbackSent ? (
              <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-[12px] text-emerald-500">
                Thanks! Feedback saved locally for your workspace review.
              </p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!feedbackText.trim()) return;
                  try {
                    const prev = JSON.parse(localStorage.getItem('htt.feedback.v1') ?? '[]');
                    prev.unshift({ text: feedbackText.trim(), page: pathname, at: new Date().toISOString() });
                    localStorage.setItem('htt.feedback.v1', JSON.stringify(prev.slice(0, 50)));
                  } catch {
                    // ignore
                  }
                  setFeedbackText('');
                  setFeedbackSent(true);
                }}
                className="mt-3 space-y-3"
              >
                <textarea
                  rows={4}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="It broke when I... / It would help if..."
                  className="w-full rounded-xl border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] p-2.5 text-[12.5px] text-[color:var(--color-ink)] outline-none focus:border-[color:var(--color-blue-400)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackOpen(false)}
                    className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] text-[color:var(--color-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{ backgroundColor: personalization.accentColor }}
                    className="rounded-lg px-3.5 py-1.5 text-[11.5px] font-semibold text-white"
                  >
                    Send report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
