'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { BrandLink } from '@/components/brand';
import { ThemeToggle } from '@/components/theme-provider';
import { buttonClass } from '@/components/ui';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/features', label: 'Product' },
  { href: '/markets', label: 'Markets' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/demo', label: 'Demo' },
  { href: '/help', label: 'Help' },
];

export function MarketingNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-[color:var(--color-line)] bg-[color:var(--color-rail)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-5">
        <BrandLink />

        <nav aria-label="Public navigation" className="hidden items-center gap-0.5 md:flex">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-8 items-center rounded-md px-3 text-[12.5px] transition-colors',
                  active
                    ? 'bg-[color:var(--color-panel)] text-[color:var(--color-ink)]'
                    : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-panel)]/60 hover:text-[color:var(--color-ink)]'
                )}
              >
                {link.label}
                {active ? (
                  <span className="absolute inset-x-2 -bottom-[13px] h-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {signedIn ? (
            <Link href="/dashboard" className={buttonClass('primary', 'sm')}>
              Open terminal
            </Link>
          ) : (
            <>
              <Link href="/login" className={buttonClass('ghost', 'sm')}>
                Log in
              </Link>
              <Link href="/register" className={buttonClass('primary', 'sm')}>
                Start free trial
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-9 w-9 place-items-center rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-ink)] md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-public-nav"
        >
          {open ? <X size={17} /> : <Menu size={17} />}
        </button>
      </div>

      {open ? (
        <div
          id="mobile-public-nav"
          className="border-t border-[color:var(--color-line)] bg-[color:var(--color-sidebar)] backdrop-blur-xl md:hidden"
        >
          <nav aria-label="Mobile public navigation" className="space-y-1 px-5 py-4">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex h-10 items-center rounded-md px-3 text-[13px] text-[color:var(--color-muted)] hover:bg-[color:var(--color-panel)] hover:text-[color:var(--color-ink)]"
              >
                {link.label}
              </Link>
            ))}
            <div className="flex items-center justify-between border-t border-[color:var(--color-line-soft)] px-1 pt-3">
              <span className="text-[12px] text-[color:var(--color-muted)]">Appearance</span>
              <ThemeToggle />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-3">
              <Link href={signedIn ? '/dashboard' : '/login'} className={buttonClass('secondary', 'md')}>
                {signedIn ? 'Terminal' : 'Log in'}
              </Link>
              <Link href={signedIn ? '/pricing' : '/register'} className={buttonClass('primary', 'md')}>
                {signedIn ? 'Membership' : 'Start trial'}
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
