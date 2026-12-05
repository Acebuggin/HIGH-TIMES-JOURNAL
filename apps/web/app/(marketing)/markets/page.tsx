import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge, ButtonLink, SectionHeading } from '@/components/ui';
import { MARKET_PAGES } from '@/lib/markets';
import { INSTRUMENTS, ASSET_CLASSES } from '@htt/engine';

export const metadata: Metadata = {
  title: 'Supported markets',
  description:
    'Futures, forex, CFDs, equities, options, crypto spot, crypto derivatives, prop firm accounts and custom instruments — each with the correct calculation basis.',
};

const BASIS: Record<string, string> = {
  'futures-trading-journal': 'Ticks × tick value × contracts, with fees separated',
  'forex-trading-journal': 'Pip value × lot size × units, with swap and commission',
  'cfd-trading-journal': 'Point value × units, with financing separated',
  'stock-trading-journal': 'Share quantity × price change, with partial lots',
  'options-trading-journal': 'Premium change × contract multiplier',
  'crypto-trading-journal': 'Fractional units × price change, with funding',
  'prop-firm-trading-journal': 'Realised P&L against account rules and limits',
};

const PRINCIPLES = [
  {
    title: 'Paper and backtest books',
    body: 'Keep simulated and backtested results in their own accounts so they never contaminate live performance.',
  },
  {
    title: 'Multi-currency accounts',
    body: 'Set an account currency and an explicit conversion rate per trade. The rate you used is stored with the trade.',
  },
  {
    title: 'Notional and exposure',
    body: 'Position notional is derived from quantity, price and the instrument multiplier for size analysis.',
  },
];

export default function MarketsPage() {
  const counts = ASSET_CLASSES.map((assetClass) => ({
    ...assetClass,
    count: INSTRUMENTS.filter((instrument) => instrument.assetClass === assetClass.value).length,
  }));

  return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[color:var(--color-line-soft)] pb-6">
        <SectionHeading
          eyebrow="Coverage"
          title="One journal. Every market."
          description="Futures, forex, CFDs, stocks, options and crypto — each with the right P&L maths and a record of how every trade was calculated."
        />
        <ButtonLink href="/register">Start free trial</ButtonLink>
      </div>

      <section className="py-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[color:var(--color-ink)]">Market coverage</h2>
            <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
              Seven market guides, one calculation engine, no separate product tiers.
            </p>
          </div>
          <Badge tone="info">{MARKET_PAGES.length} guides</Badge>
        </div>

        <div className="overflow-x-auto rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
          <table className="w-full min-w-[760px] text-left">
            <thead className="border-b border-[color:var(--color-line)] text-[10.5px] uppercase tracking-[0.11em] text-[color:var(--color-muted-dim)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Market</th>
                <th className="px-4 py-2.5 font-medium">Asset class</th>
                <th className="px-4 py-2.5 font-medium">Calculation basis</th>
                <th className="px-4 py-2.5 font-medium">Examples</th>
                <th className="px-4 py-2.5 text-right font-medium">Guide</th>
              </tr>
            </thead>
            <tbody>
              {MARKET_PAGES.map((page) => (
                <tr key={page.slug} className="border-b border-[color:var(--color-line-soft)] last:border-0 hover:bg-[color:var(--color-line-soft)]">
                  <td className="px-4 py-3">
                    <Link href={`/markets/${page.slug}`} className="text-[12.5px] font-medium text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]">
                      {page.nav}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-[color:var(--color-muted)]">{page.eyebrow}</td>
                  <td className="px-4 py-3 text-[11px] text-[color:var(--color-muted)]">{BASIS[page.slug]}</td>
                  <td className="px-4 py-3 font-mono text-[10.5px] text-[color:var(--color-muted-dim)]">
                    {page.instrumentExamples.slice(0, 2).map((example) => example.symbol).join(' · ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/markets/${page.slug}`}
                      className="inline-flex items-center gap-1 text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
                    >
                      Open <ArrowRight size={11} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-6 border-y border-[color:var(--color-line-soft)] py-8 lg:grid-cols-[1fr_1fr]">
        <div>
          <h2 className="text-[16px] font-semibold text-[color:var(--color-ink)]">Seeded instrument catalogue</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            {INSTRUMENTS.length} instruments ship with specifications. Every field is editable, and every customer
            gets their own copy so one person’s overrides never affect anyone else.
          </p>
          <div className="mt-4 overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
            {counts.map((row) => (
              <div
                key={row.value}
                className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-2.5 last:border-0"
              >
                <span className="text-[11.5px] text-[color:var(--color-muted)]">{row.label}</span>
                <span className="font-mono text-[11.5px] text-[color:var(--color-ink)]">{row.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-blue-300)]">
            Beyond the list
          </p>
          <h2 className="mt-2 text-[16px] font-semibold text-[color:var(--color-ink)]">Custom instruments</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[color:var(--color-muted)]">
            Define your own symbol, tick size, tick value or point value, currency and default fees. Custom
            instruments behave identically to built-in ones in every calculation and report.
          </p>
          <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
            <p className="text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Specification values are stored with the trade, so a future review can explain the exact basis used.
            </p>
          </div>
        </div>
      </section>

      <section className="py-8">
        <h2 className="text-[16px] font-semibold text-[color:var(--color-ink)]">What every market shares</h2>
        <div className="mt-4 grid gap-0 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {PRINCIPLES.map((item) => (
            <div key={item.title} className="py-3.5 sm:px-4 sm:py-3.5 sm:first:pl-0 sm:last:pr-0">
              <h3 className="text-[12px] font-medium text-[color:var(--color-ink)]">{item.title}</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-3">
        <p className="text-[12px] text-[color:var(--color-muted)]">
          Not seeing your broker or contract? Add it as a custom instrument.
        </p>
        <ButtonLink href="/register" variant="secondary" size="sm">
          Start with every market
        </ButtonLink>
      </section>
    </div>
  );
}
