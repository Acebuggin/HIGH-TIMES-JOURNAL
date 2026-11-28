import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge, Card, SectionHeading } from '@/components/ui';
import { MARKET_PAGES } from '@/lib/markets';
import { INSTRUMENTS, ASSET_CLASSES } from '@htt/engine';

export const metadata: Metadata = {
  title: 'Supported markets',
  description:
    'Futures, forex, CFDs, equities, options, crypto spot, crypto derivatives, prop firm accounts and custom instruments — each with the correct calculation basis.',
};

export default function MarketsPage() {
  const counts = ASSET_CLASSES.map((assetClass) => ({
    ...assetClass,
    count: INSTRUMENTS.filter((instrument) => instrument.assetClass === assetClass.value).length,
  }));

  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <SectionHeading
        eyebrow="Coverage"
        title="Every major market, one ledger"
        description="Each asset class has its own economics. The journal applies the right multiplier for the instrument you actually traded — and records which basis it used."
      />

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MARKET_PAGES.map((page) => (
          <Link key={page.slug} href={`/markets/${page.slug}`} className="group">
            <Card className="h-full p-5 transition-colors group-hover:border-[color:var(--color-blue-500)]/40">
              <div className="flex items-center justify-between">
                <Badge tone="info">{page.eyebrow}</Badge>
                <ArrowRight size={15} className="text-[color:var(--color-muted-dim)] transition-colors group-hover:text-white" />
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-white">{page.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{page.description}</p>
            </Card>
          </Link>
        ))}
        <Card className="h-full p-5">
          <Badge>Beyond the list</Badge>
          <h3 className="mt-3 text-[15px] font-semibold text-white">Custom instruments</h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
            Define your own symbol, tick size, tick value or point value, currency and default fees. Custom
            instruments behave identically to built-in ones in every calculation and report.
          </p>
        </Card>
      </div>

      <div className="mt-14">
        <h2 className="text-lg font-semibold text-white">Seeded instrument catalogue</h2>
        <p className="mt-1 text-[13px] text-[color:var(--color-muted)]">
          {INSTRUMENTS.length} instruments ship with verified specifications. Every field is editable, and every
          customer gets their own copy so one person’s overrides never affect anyone else.
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {counts.map((row) => (
            <div
              key={row.value}
              className="flex items-center justify-between rounded-xl border border-[color:var(--color-line-soft)] bg-white/[0.02] px-4 py-3"
            >
              <span className="text-[13px] text-[color:var(--color-muted)]">{row.label}</span>
              <span className="font-mono text-[12px] text-white">{row.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {[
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
        ].map((item) => (
          <Card key={item.title}>
            <h3 className="text-[14px] font-semibold text-white">{item.title}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
