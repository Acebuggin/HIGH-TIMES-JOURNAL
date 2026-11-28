import Link from 'next/link';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/features', label: 'Features' },
      { href: '/markets', label: 'Supported markets' },
      { href: '/demo', label: 'Interactive demo' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/changelog', label: 'Changelog' },
      { href: '/status', label: 'System status' },
    ],
  },
  {
    title: 'Journals',
    links: [
      { href: '/markets/futures-trading-journal', label: 'Futures journal' },
      { href: '/markets/forex-trading-journal', label: 'Forex journal' },
      { href: '/markets/cfd-trading-journal', label: 'CFD journal' },
      { href: '/markets/stock-trading-journal', label: 'Stock journal' },
      { href: '/markets/options-trading-journal', label: 'Options journal' },
      { href: '/markets/crypto-trading-journal', label: 'Crypto journal' },
      { href: '/markets/prop-firm-trading-journal', label: 'Prop firm journal' },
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
    <footer className="border-t border-white/[0.06] bg-[#04060b]">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[color:var(--color-blue-500)] text-[13px] font-bold text-white">
                HT
              </span>
              <span className="text-[13px] font-semibold tracking-[0.16em] text-white">HIGH TIMES</span>
            </div>
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-[color:var(--color-muted)]">
              A cloud trading journal for people who take their process seriously. Every market, one ledger,
              honest numbers.
            </p>
            <p className="mt-4 text-[11px] text-[color:var(--color-muted-dim)]">
              Trading involves substantial risk. Nothing here is financial advice or a performance claim.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                {column.title}
              </p>
              <ul className="space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[13px] text-[color:var(--color-muted)] transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-[11px] text-[color:var(--color-muted-dim)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} HIGH TIMES TRADINGS. All rights reserved.</p>
          <p>Built for futures, forex, CFDs, equities, options and crypto.</p>
        </div>
      </div>
    </footer>
  );
}
