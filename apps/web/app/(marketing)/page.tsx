import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BarChart3,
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
import { Badge, ButtonLink, Card, SectionHeading } from '@/components/ui';
import { PLAN_LIST, MEMBERSHIP_FEATURES } from '@/lib/billing/plans';

export const metadata: Metadata = {
  title: 'HIGH TIMES TRADINGS — One journal for every market',
  description:
    'A cloud trading journal for futures, forex, CFDs, equities, options and crypto. Instrument-aware P&L, execution-level CSV import, private screenshots and analytics with honest sample sizes.',
};

const MARKETS = [
  'Futures',
  'Forex',
  'CFDs',
  'Equities',
  'Options',
  'Crypto spot',
  'Crypto perps',
  'Prop firms',
];

const FEATURES = [
  {
    icon: CalendarDays,
    title: 'Trading calendar',
    body: 'Every session as a P&L cell with trade count, review status and screenshot count. Click a day for trades, notes, reviews and screenshots in one panel.',
  },
  {
    icon: Gauge,
    title: 'Performance lab',
    body: 'Equity, drawdown, profit factor, expectancy, R-multiples, streaks and breakdowns by instrument, strategy, session, hour and weekday.',
  },
  {
    icon: Upload,
    title: 'Execution-level import',
    body: 'Drop a broker CSV. The importer detects the format, maps columns, reconstructs partial fills and refuses duplicates — with a preview before anything is written.',
  },
  {
    icon: Camera,
    title: 'Private screenshots',
    body: 'Paste or drop charts onto any trade. Files are validated, stored privately, and served only through short-lived signed links tied to your account.',
  },
  {
    icon: Layers,
    title: 'Strategy playbook',
    body: 'Codify entries, exits, risk rules and checklists, then compare how each playbook actually performs instead of how it felt.',
  },
  {
    icon: RefreshCw,
    title: 'Cloud sync',
    body: 'The same journal on your desktop, tablet and phone. Manage and revoke sessions from any device when something looks unfamiliar.',
  },
];

const ACCURACY = [
  {
    title: 'Contract-aware maths',
    body: 'Futures use tick value over tick size. Forex uses pip value per lot. Options use the contract multiplier. Equities and crypto use units held. The basis is stored with every trade.',
  },
  {
    title: 'Imported vs calculated',
    body: 'When a broker export includes its own P&L, we keep both numbers and show the difference instead of silently overwriting either one.',
  },
  {
    title: 'Sample sizes, always',
    body: 'Every breakdown states how many trades it is based on. No conclusions from a three-trade sample, and no invented excursion statistics without market data.',
  },
];

const FAQ = [
  {
    q: 'Do I need to install anything?',
    a: 'No. HIGH TIMES TRADINGS runs in the browser on Windows, macOS, Linux, iOS and Android. There is no installer, no license key and no per-computer activation.',
  },
  {
    q: 'What does it cost?',
    a: 'Every account starts with a 14-day free trial and no card. After that it is $5 per month or $35 per year, and both plans include the complete platform and every supported market. There are no feature-locked tiers.',
  },
  {
    q: 'What happens if I cancel?',
    a: 'You keep full access until the end of the period you already paid for. After that your journal becomes read-only and stays exportable — your records are never deleted or held hostage.',
  },
  {
    q: 'Which brokers are supported?',
    a: 'The importer handles completed-trade and execution-level CSVs with automatic format detection and manual column mapping, so any platform that can export CSV is supported. Format-specific presets are labelled as such only after testing.',
  },
];

function EquityPreview() {
  return (
    <svg viewBox="0 0 520 150" className="h-full w-full" role="img" aria-label="Illustrative equity curve">
      <defs>
        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3d7bff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3d7bff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[30, 70, 110].map((y) => (
        <line key={y} x1="0" y1={y} x2="520" y2={y} stroke="#18233c" strokeWidth="1" strokeDasharray="3 5" />
      ))}
      <path
        d="M0 118 L26 110 L52 116 L78 96 L104 101 L130 84 L156 90 L182 72 L208 79 L234 62 L260 68 L286 50 L312 58 L338 40 L364 47 L390 33 L416 41 L442 26 L468 32 L494 18 L520 22"
        fill="none"
        stroke="#5b91ff"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M0 118 L26 110 L52 116 L78 96 L104 101 L130 84 L156 90 L182 72 L208 79 L234 62 L260 68 L286 50 L312 58 L338 40 L364 47 L390 33 L416 41 L442 26 L468 32 L494 18 L520 22 L520 150 L0 150 Z"
        fill="url(#fill)"
      />
    </svg>
  );
}

function TerminalPreview() {
  return (
    <div className="surface overflow-hidden p-0 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
      <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[color:var(--color-gain)]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
            Command Center
          </span>
        </div>
        <Badge tone="info">Illustrative data</Badge>
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 py-4">
        {[
          { label: 'Net P&L', value: '+$4,182.50', tone: 'text-[color:var(--color-gain)]' },
          { label: 'Profit factor', value: '1.87', tone: 'text-white' },
          { label: 'Max drawdown', value: '-$721.00', tone: 'text-[color:var(--color-loss)]' },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-2.5">
            <p className="text-[9px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">{item.label}</p>
            <p className={`mt-1 text-sm font-semibold tnum ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="h-[130px] px-2">
        <EquityPreview />
      </div>

      <div className="border-t border-[color:var(--color-line-soft)] px-4 py-3">
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 21 }).map((_, index) => {
            const values = [42, -18, 76, 0, -33, 58, 91, -12, 24, -60, 18, 47, 0, 33, -25, 64, 12, -8, 81, 0, 55];
            const value = values[index] ?? 0;
            return (
              <div
                key={index}
                className="h-6 rounded-[4px]"
                style={{
                  background:
                    value > 0
                      ? `rgba(47,212,138,${0.14 + Math.min(value, 100) / 220})`
                      : value < 0
                        ? `rgba(255,90,106,${0.14 + Math.min(-value, 100) / 220})`
                        : 'rgba(255,255,255,0.04)',
                }}
              />
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-[color:var(--color-muted-dim)]">
          Calendar cells · 21 sessions · 3 reviewed
        </p>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-28">
          <div className="animate-rise">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[color:var(--color-line)] bg-white/[0.03] px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-gain)]" />
              <span className="text-[11px] font-medium tracking-wide text-[color:var(--color-muted)]">
                Browser-based · no installation
              </span>
            </div>

            <h1 className="text-4xl font-semibold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[56px]">
              Every market.
              <br />
              <span className="bg-gradient-to-r from-[color:var(--color-blue-300)] to-[color:var(--color-blue-500)] bg-clip-text text-transparent">
                One honest ledger.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[color:var(--color-muted)] sm:text-base">
              HIGH TIMES TRADINGS is a cloud trading journal for futures, forex, CFDs, equities, options and
              crypto. It calculates P&amp;L the way each instrument actually works, imports executions without
              duplicating them, and keeps your screenshots private.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <ButtonLink href="/register" size="lg">
                Start your free trial
                <ArrowRight size={16} />
              </ButtonLink>
              <ButtonLink href="/pricing" variant="secondary" size="lg">
                See pricing
              </ButtonLink>
            </div>

            <p className="mt-4 text-[12px] text-[color:var(--color-muted-dim)]">
              14 days free · no card · then $5/month or $35/year · cancel any time
            </p>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {['No installers', 'No license keys', 'No feature tiers'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 text-[12px] text-[color:var(--color-muted)]">
                  <Check size={13} className="text-[color:var(--color-gain)]" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="animate-rise lg:pl-4" style={{ animationDelay: '120ms' }}>
            <TerminalPreview />
          </div>
        </div>
      </section>

      <section className="border-y border-white/[0.06] bg-white/[0.015]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-6">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted-dim)]">
            Built for
          </span>
          {MARKETS.map((market) => (
            <span key={market} className="text-[13px] font-medium text-[color:var(--color-muted)]">
              {market}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <SectionHeading
          eyebrow="Accuracy first"
          title="Numbers you can defend"
          description="Most journals multiply a price difference by a number they guessed. This one knows what a tick, a pip and a contract actually are — and shows you the basis it used."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {ACCURACY.map((item) => (
            <Card key={item.title} className="p-6">
              <h3 className="text-[15px] font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid gap-4 rounded-2xl border border-[color:var(--color-line-soft)] bg-[#070b14] p-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { symbol: 'NQ', basis: '$5 tick ÷ 0.25 = $20 / point', class: 'Future' },
            { symbol: 'EURUSD', basis: '$10 pip ÷ 0.0001 = $100,000 / 1.0000', class: 'Forex' },
            { symbol: 'SPX option', basis: '100 × premium per contract', class: 'Option' },
            { symbol: 'BTC', basis: '1 unit = $1 per $1 move', class: 'Crypto' },
          ].map((row) => (
            <div key={row.symbol}>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] font-semibold text-white">{row.symbol}</span>
                <Badge>{row.class}</Badge>
              </div>
              <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[color:var(--color-muted)]">{row.basis}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-white/[0.06] bg-[#05080f]">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionHeading
            eyebrow="The workspace"
            title="A terminal, not a spreadsheet"
            description="Twelve connected modules share one dataset, so a trade you log on your phone appears in the calendar, analytics and review room immediately."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="group p-5 transition-colors hover:border-[color:var(--color-blue-500)]/40">
                <feature.icon size={18} className="text-[color:var(--color-blue-400)]" />
                <h3 className="mt-3 text-[14px] font-semibold text-white">{feature.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{feature.body}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8">
            <Link
              href="/features"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[color:var(--color-blue-300)] hover:text-white"
            >
              See every module <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Privacy"
              title="Your charts are nobody else's business"
              description="Screenshots are validated on upload, stored in private object storage, and served through signed links that expire. There is no public bucket and no permanent image URL."
            />
            <ul className="mt-6 space-y-3">
              {[
                { icon: Lock, text: 'Signed, short-lived access URLs for every attachment' },
                { icon: ShieldCheck, text: 'Per-customer ownership enforced on every query' },
                { icon: BarChart3, text: 'Administrators see billing state, never your trade content' },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-3">
                  <item.icon size={16} className="mt-0.5 text-[color:var(--color-blue-400)]" />
                  <span className="text-[13px] leading-relaxed text-[color:var(--color-muted)]">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <Card className="p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted-dim)]">
              Membership
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {PLAN_LIST.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 ${
                    plan.id === 'annual'
                      ? 'border-[color:var(--color-blue-500)]/40 bg-[color:var(--color-blue-500)]/[0.06]'
                      : 'border-[color:var(--color-line)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-white">{plan.name}</span>
                    {plan.badge ? <Badge tone="info">{plan.badge}</Badge> : null}
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {plan.priceLabel}
                    <span className="ml-1 text-[11px] font-normal text-[color:var(--color-muted)]">
                      /{plan.interval}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-[color:var(--color-muted)]">{plan.summary}</p>
                </div>
              ))}
            </div>
            <ul className="mt-5 space-y-2">
              {MEMBERSHIP_FEATURES.slice(0, 4).map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-[12.5px] text-[color:var(--color-muted)]">
                  <Check size={13} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                  {feature}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <ButtonLink href="/pricing" className="w-full">
                Compare plans
              </ButtonLink>
            </div>
          </Card>
        </div>
      </section>

      <section className="border-t border-white/[0.06] bg-[#05080f]">
        <div className="mx-auto max-w-4xl px-5 py-20">
          <SectionHeading eyebrow="Questions" title="The short answers" align="center" />
          <div className="mt-10 divide-y divide-white/[0.06]">
            {FAQ.map((item) => (
              <div key={item.q} className="py-5">
                <h3 className="text-[14px] font-medium text-white">{item.q}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[color:var(--color-muted)]">{item.a}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link href="/faq" className="text-[13px] font-medium text-[color:var(--color-blue-300)] hover:text-white">
              Read the full FAQ
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="surface relative overflow-hidden px-6 py-14 text-center glow-blue">
          <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-60" aria-hidden />
          <div className="relative">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Start journaling in the next five minutes
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[14px] text-[color:var(--color-muted)]">
              Create an account and use the whole platform free for 14 days — log a trade or import a broker CSV and
              see your first month in one screen. No card required.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/register" size="lg">
                Start your free trial
              </ButtonLink>
              <ButtonLink href="/markets" variant="secondary" size="lg">
                Explore market support
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
