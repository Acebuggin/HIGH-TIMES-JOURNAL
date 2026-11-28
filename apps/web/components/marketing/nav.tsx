'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { buttonClass } from '@/components/ui';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/features', label: 'Features' },
  { href: '/markets', label: 'Markets' },
  { href: '/demo', label: 'Live demo' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/help', label: 'Help' },
];

export function MarketingNav({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#04060b]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="HIGH TIMES TRADINGS home">
          <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-[color:var(--color-blue-500)] text-[13px] font-bold text-white">
            HT
            <span className="absolute inset-0 rounded-lg ring-1 ring-inset ring-white/25" />
          </span>
          <span className="text-[13px] font-semibold tracking-[0.16em] text-white">HIGH TIMES</span>
          <span className="hidden text-[11px] font-medium tracking-[0.18em] text-[color:var(--color-muted-dim)] sm:block">
            TRADINGS
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-[13px] text-[color:var(--color-muted)] transition-colors hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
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
                Start now
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-white md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X size={17} /> : <Menu size={17} />}
        </button>
      </div>

      <div className={cn('border-t border-white/[0.06] md:hidden', open ? 'block' : 'hidden')}>
        <div className="space-y-1 px-5 py-4">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm text-[color:var(--color-muted)] hover:bg-white/5 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
          <div className="grid grid-cols-2 gap-2 pt-3">
            <Link href={signedIn ? '/dashboard' : '/login'} className={buttonClass('secondary', 'md')}>
              {signedIn ? 'Terminal' : 'Log in'}
            </Link>
            <Link href={signedIn ? '/pricing' : '/register'} className={buttonClass('primary', 'md')}>
              {signedIn ? 'Membership' : 'Start now'}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
