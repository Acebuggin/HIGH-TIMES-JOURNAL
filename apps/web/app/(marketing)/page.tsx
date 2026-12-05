import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  Gauge,
  Layers,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { TerminalPreview } from '@/components/marketing/terminal-preview';
import { Badge, ButtonLink, SectionHeading } from '@/components/ui';
import { PLAN_LIST, MEMBERSHIP_FEATURES } from '@/lib/billing/plans';

export const metadata: Metadata = {
  title: 'HIGH TIMES TRADINGS — One journal for every market',
  description:
    'A browser-based trading journal for futures, forex, CFDs, equities, options and crypto. Instrument-aware P&L, execution-level CSV import, private screenshots and analytics with sample sizes.',
};

const MARKETS = ['Futures', 'Forex', 'CFDs', 'Equities', 'Options', 'Crypto spot', 'Crypto perps', 'Prop firms'];

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'Trading calendar',
    body: 'A real month grid with net P&L, trade count, review state and screenshots. Open any day for its trades, notes and images.',
  },
  {
    icon: Gauge,
    title: 'Performance Lab',
    body: 'Equity, drawdown, profit factor, expectancy, streaks and breakdowns by instrument, strategy, session, hour and weekday — each with its sample size.',
  },
  {
    icon: Upload,
    title: 'Execution-level import',
    body: 'Detect a broker CSV, map columns, rebuild partial fills and preview every row before writing. Overlaps are flagged, not silently duplicated.',
  },
  {
    icon: Camera,
    title: 'Private screenshots',
    body: 'Paste or drop charts onto a trade. Attachments are validated, stored privately and served through expiring links tied to your account.',
  },
  {
    icon: Layers,
    title: 'Playbook and reviews',
    body: 'Codify entries, exits, risk rules and checklists. Review the day, keep mistakes and lessons, then compare what your playbook actually did.',
  },
  {
    icon: RefreshCw,
    title: 'One cloud journal',
    body: 'Sign in from any browser. Sessions can be reviewed and revoked, records stay exportable, and cancelling never deletes your history.',
  },
];

const ACCURACY = [
  {
    label: 'Futures',
    title: 'Contract-aware maths',
    body: 'Tick value over tick size, with the contract specification stored beside every calculation.',
  },
  {
    label: 'Forex & CFDs',
    title: 'Units stated explicitly',
    body: 'Pip value, lot size and FX conversion are visible, not buried in a single guessed number.',
  },
  {
    label: 'Options',
    title: 'Premium × multiplier',
    body: 'Contract multiplier and premium basis are recorded so an option trade is not treated like a stock.',
  },
  {
    label: 'Crypto',
    title: 'Fractional size',
    body: 'Spot and perpetual positions keep their unit basis, fees, funding and signed adjustments.',
  },
];

const FAQ = [
  {
    q: 'Do I need to install anything?',
    a: 'No. HIGH TIMES TRADINGS runs in the browser on Windows, macOS, Linux, iOS and Android. There is no installer, license key or per-computer activation.',
  },
  {
    q: 'What does it cost?',
    a: 'Every account starts with a 14-day free trial and no card. After that it is $5 per month or $35 per year, and both plans include the complete platform and every supported market.',
  },
  {
    q: 'What happens if I cancel?',
    a: 'You keep full access until the end of the period you already paid for. After that your journal becomes read-only and stays exportable — your records are never deleted or held hostage.',
  },
  {
    q: 'Which brokers are supported?',
    a: 'The importer handles completed-trade and execution-level CSVs with detection and manual column mapping, so any platform that exports CSV can be used. Format presets are only labelled verified after testing.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="border-b border-[color:var(--color-line-soft)]">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:items-center lg:py-16">
          <div>
            <div className="mb-4 inline-flex h-7 items-center gap-2 rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-gain)]" />
              <span className="text-[10.5px] font-medium tracking-wide text-[color:var(--color-muted)]">
                Cloud trading journal
              </span>
            </div>

            <h1 className="text-[38px] font-semibold leading-[1.07] tracking-[-0.035em] text-[color:var(--color-ink)] sm:text-[46px]">
              Track your trades.
              <br />
              <span className="text-[color:var(--color-blue-300)]">Master your edge.</span>
            </h1>

            <p className="mt-5 max-w-lg text-[14px] leading-relaxed text-[color:var(--color-muted)]">
              One private workspace for every market. Accurate instrument-aware P&amp;L, execution-level imports,
              a calendar that opens into the day, and analytics that never hide their sample size.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/register" size="lg">
                Start your free trial
                <ArrowRight size={15} />
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" size="lg">
                Open live demo
              </ButtonLink>
            </div>

            <p className="mt-3 text-[11.5px] text-[color:var(--color-muted-dim)]">
              14 days free · no card · then $5/month or $35/year · cancel any time
            </p>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[color:var(--color-line-soft)] pt-4">
              {['No installers', 'No license keys', 'No feature tiers'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 text-[11.5px] text-[color:var(--color-muted)]">
                  <Check size={12} className="text-[color:var(--color-gain)]" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="min-w-0 lg:pl-2">
            <TerminalPreview />
            <p className="mt-2 text-right text-[10px] text-[color:var(--color-muted-dim)]">
              Synthetic data · actual interface structure
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-7 gap-y-2 px-5 py-4">
          <span className="text-[9.5px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-muted-dim)]">
            Built for
          </span>
          {MARKETS.map((market) => (
            <span key={market} className="text-[11.5px] text-[color:var(--color-muted)]">
              {market}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-14">
        <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
          <SectionHeading
            eyebrow="The workspace"
            title="Everything in one place"
            description="Log a trade once and it appears in the calendar, ledger, analytics, reviews and exports. No second spreadsheet."
          />
          <div className="grid gap-x-8 gap-y-0 sm:grid-cols-2">
            {FEATURES.map((feature, index) => (
              <div
                key={feature.title}
                className="flex gap-3 border-b border-[color:var(--color-line-soft)] py-4 first:border-t sm:[&:nth-child(2)]:border-t"
              >
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-blue-300)]">
                  <feature.icon size={14} />
                </span>
                <div>
                  <h3 className="text-[13px] font-medium text-[color:var(--color-ink)]">
                    <span className="mr-1.5 font-mono text-[10px] text-[color:var(--color-muted-dim)]">
                      0{index + 1}
                    </span>
                    {feature.title}
                  </h3>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[color:var(--color-line-soft)] bg-[color:var(--color-sidebar)]">
        <div className="mx-auto max-w-[1200px] px-5 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              eyebrow="Calculation basis"
              title="A P&L you can audit"
              description="The market basis is stored with every trade and shown beside the result. Imported broker P&L stays separate from the calculated figure."
            />
            <Link
              href="/markets"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
            >
              Browse supported markets <ArrowRight size={13} />
            </Link>
          </div>

          <div className="mt-7 grid gap-px overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-2 lg:grid-cols-4">
            {ACCURACY.map((item) => (
              <div key={item.label} className="bg-[color:var(--color-panel)] p-4">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[color:var(--color-blue-300)]">
                  {item.label}
                </p>
                <h3 className="mt-2 text-[12.5px] font-medium text-[color:var(--color-ink)]">{item.title}</h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-14">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          <div>
            <SectionHeading
              eyebrow="Privacy and access"
              title="Your records stay yours"
              description="Attachments are private, access is scoped to the owning customer, and administrators see billing metadata — not your trades, notes or screenshots."
            />
            <ul className="mt-5 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
              {[
                { icon: Lock, text: 'Signed, short-lived access URLs for every attachment' },
                { icon: ShieldCheck, text: 'Ownership enforced on every query, action and file request' },
                { icon: Gauge, text: 'Analytics state sample sizes instead of inventing confidence' },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-3 py-3">
                  <item.icon size={15} className="mt-0.5 shrink-0 text-[color:var(--color-blue-300)]" />
                  <span className="text-[12px] leading-relaxed text-[color:var(--color-muted)]">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
            <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[color:var(--color-muted-dim)]">
                  Membership
                </p>
                <p className="mt-1 text-[12px] text-[color:var(--color-ink)]">Every feature. Two billing intervals.</p>
              </div>
              <Badge tone="info">14-day trial</Badge>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {PLAN_LIST.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded border p-3.5 ${
                    plan.id === 'annual'
                      ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-accent-soft)]/35'
                      : 'border-[color:var(--color-line)] bg-[color:var(--color-rail)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[color:var(--color-ink)]">{plan.name}</span>
                    {plan.badge ? <Badge tone="info">{plan.badge}</Badge> : null}
                  </div>
                  <p className="mt-1.5 text-[24px] font-semibold tracking-tight text-[color:var(--color-ink)]">
                    {plan.priceLabel}
                    <span className="ml-1 text-[10px] font-normal text-[color:var(--color-muted)]">
                      /{plan.interval}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted)]">{plan.summary}</p>
                </div>
              ))}
            </div>

            <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {MEMBERSHIP_FEATURES.slice(0, 4).map((feature) => (
                <li key={feature} className="flex items-start gap-1.5 text-[11px] text-[color:var(--color-muted)]">
                  <Check size={11} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                  {feature}
                </li>
              ))}
            </ul>

            <ButtonLink href="/pricing" className="mt-4 w-full">
              Compare plans
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="border-t border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)]">
        <div className="mx-auto max-w-[960px] px-5 py-12">
          <SectionHeading eyebrow="Questions" title="The short answers" />
          <div className="mt-6 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
            {FAQ.map((item) => (
              <div key={item.q} className="grid gap-1 py-4 sm:grid-cols-[0.8fr_1.2fr] sm:gap-8">
                <h3 className="text-[12.5px] font-medium text-[color:var(--color-ink)]">{item.q}</h3>
                <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{item.a}</p>
              </div>
            ))}
          </div>
          <Link
            href="/faq"
            className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
          >
            Read the full FAQ <ArrowRight size={13} />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-12">
        <div className="flex flex-col justify-between gap-5 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-5 py-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[18px] font-semibold tracking-tight text-[color:var(--color-ink)]">Start with one trade.</h2>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-[color:var(--color-muted)]">
              Free for 14 days. Log a trade or import a broker CSV and see the whole workspace before you pay.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <ButtonLink href="/register">Start your free trial</ButtonLink>
            <ButtonLink href="/markets" variant="secondary">
              Explore markets
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
