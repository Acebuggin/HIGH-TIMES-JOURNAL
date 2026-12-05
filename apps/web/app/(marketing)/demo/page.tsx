import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { DemoTerminal } from '@/components/marketing/demo-terminal';
import { Badge, ButtonLink } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Interactive demo — explore the trading terminal',
  description:
    'Explore a read-only HIGH TIMES TRADINGS demo built entirely from synthetic trading records. Select an account, date range, calendar day and trade without creating an account.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function DemoPage() {
  return (
    <div className="bg-[color:var(--color-canvas)]">
      <section className="border-b border-[color:var(--color-line-soft)]">
        <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-5 px-5 py-8 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="info">Public demo</Badge>
              <Badge tone="warn">Synthetic data</Badge>
              <Badge>Read-only</Badge>
            </div>
            <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.03em] text-[color:var(--color-ink)] sm:text-[34px]">
              Explore the terminal before you sign up.
            </h1>
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
              This is a complete static demonstration of the journal workspace. Choose an account or date range,
              select a calendar day, open a trade and move through the analytics. Every record is invented, and
              nothing you do here is saved.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <ButtonLink href="/register">
              Start a real free trial <ArrowRight size={14} />
            </ButtonLink>
            <ButtonLink href="/pricing" variant="secondary">
              See pricing
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 text-[10.5px] text-[color:var(--color-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={12} className="text-[color:var(--color-blue-300)]" />
            Synthetic fixtures only
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock size={12} className="text-[color:var(--color-blue-300)]" />
            No account session or customer API
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-[color:var(--color-blue-300)]" />
            No writes, uploads or saved changes
          </span>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-3 py-5 sm:px-5">
        <DemoTerminal />
      </section>

      <section className="mx-auto max-w-[900px] px-5 pb-12">
        <div className="surface rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-4">
          <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">What this demo does not do</h2>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            It does not connect to a journal, subscription, broker or customer record. It does not calculate from
            live market data, place orders or promise performance. The figures are illustrative synthetic fixtures
            used only to demonstrate layout and interaction. To use the real journal,{' '}
            <Link href="/register" className="text-[color:var(--color-blue-300)] underline hover:text-[color:var(--color-ink)]">
              start the 14-day free trial
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
