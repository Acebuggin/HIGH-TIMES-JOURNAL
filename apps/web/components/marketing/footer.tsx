import Link from 'next/link';
import { BrandWordmark } from '@/components/brand';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/features', label: 'Features' },
      { href: '/markets', label: 'Supported markets' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/changelog', label: 'Changelog' },
      { href: '/status', label: 'System status' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { href: '/help', label: 'Help center' },
      { href: '/faq', label: 'FAQ' },
      { href: '/about', label: 'About' },
      { href: '/contact', label: 'Contact support' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal/privacy', label: 'Privacy policy' },
      { href: '/legal/terms', label: 'Terms of service' },
      { href: '/legal/subscription-policy', label: 'Subscription policy' },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-[color:var(--color-line)] bg-[color:var(--color-rail)] backdrop-blur-xl">
      <div className="mx-auto max-w-[1200px] px-5 py-10">
        <div className="grid gap-8 md:grid-cols-[1.35fr_repeat(3,1fr)]">
          <div>
            <BrandWordmark compact />
            <p className="mt-4 max-w-xs text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
              One cloud journal for every market. Instrument-aware P&amp;L, private screenshots and analytics
              that state their sample size.
            </p>
            <p className="mt-3 max-w-xs text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Trading involves substantial risk. Nothing here is financial advice or a performance claim.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-[color:var(--color-ink)]/80">
                {column.title}
              </p>
              <ul className="space-y-1.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[12px] text-[color:var(--color-muted)] transition-colors hover:text-[color:var(--color-ink)]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[color:var(--color-line-soft)] pt-5 text-[10.5px] text-[color:var(--color-muted-dim)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} HIGH TIMES TRADINGS. All rights reserved.</p>
          <p>Futures · Forex · CFDs · Equities · Options · Crypto</p>
        </div>
      </div>
    </footer>
  );
}
