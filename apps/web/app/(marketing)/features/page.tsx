import type { Metadata } from 'next';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Camera,
  Check,
  ClipboardList,
  Gauge,
  History,
  Layers,
  LayoutDashboard,
  LineChart,
  Notebook,
  RefreshCw,
  ShieldCheck,
  Target,
  Upload,
  Wallet,
} from 'lucide-react';
import { Badge, ButtonLink, SectionHeading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'The complete HIGH TIMES TRADINGS workspace: calendar, trade history, performance analytics, screenshots, playbooks, imports and reviews.',
};

const MODULES = [
  {
    icon: LayoutDashboard,
    name: 'Command Center',
    group: 'Overview',
    body: 'Today’s P&L, review status, current streak and the last sessions. The screen you land on when you open the journal.',
  },
  {
    icon: CalendarDays,
    name: 'Trading Calendar',
    group: 'Journal',
    body: 'Every session as a data cell. Open a day for its trades, notes, review and screenshot gallery.',
  },
  {
    icon: ClipboardList,
    name: 'Trade History',
    group: 'Journal',
    body: 'A paginated ledger for large histories, with account and instrument filters, per-trade detail and CSV export.',
  },
  {
    icon: Camera,
    name: 'Trade Vault',
    group: 'Journal',
    body: 'Per-trade and account-wide screenshot galleries with categories, annotations and a keyboard-accessible viewer.',
  },
  {
    icon: Gauge,
    name: 'Performance Lab',
    group: 'Analysis',
    body: 'Equity, drawdown, profit factor, expectancy, streaks and breakdowns by instrument, strategy, session and hour.',
  },
  {
    icon: Target,
    name: 'Review Room',
    group: 'Analysis',
    body: 'Daily, weekly and monthly reviews with plan adherence, emotional state, best setup and biggest mistake.',
  },
  {
    icon: Wallet,
    name: 'Account Center',
    group: 'Operations',
    body: 'Evaluation, funded, personal, simulated and backtest accounts with targets, limits and per-account curves.',
  },
  {
    icon: BookOpen,
    name: 'Strategy Playbook',
    group: 'Operations',
    body: 'Write entry, exit, risk and confluence rules, then compare each playbook against actual results.',
  },
  {
    icon: Upload,
    name: 'Import Center',
    group: 'Operations',
    body: 'Detect broker CSV columns, reconstruct executions, preview every trade and reverse a batch safely.',
  },
  {
    icon: History,
    name: 'Backtesting Journal',
    group: 'Operations',
    body: 'Keep backtest and paper accounts separate so simulated performance never flatters live numbers.',
  },
  {
    icon: Notebook,
    name: 'Notebook',
    group: 'Operations',
    body: 'Long-form notes, checklists and market observations with tags and pinning.',
  },
  {
    icon: ShieldCheck,
    name: 'Security and sessions',
    group: 'Account',
    body: 'Review active sessions, revoke a device, change your password, export your data and close your account.',
  },
];

const ANALYTICS = [
  'Cumulative equity with realised P&L per trade',
  'Gross and net P&L with fees separated',
  'Profit factor and expectancy with trade counts',
  'Maximum drawdown in currency and percent',
  'Win rate, average win, average loss and payoff',
  'R-multiple distribution with sample size',
  'Performance by instrument and asset class',
  'Performance by strategy, tag and direction',
  'Session, hour-of-entry and weekday breakdowns',
  'Weekday × hour heatmap',
  'Winning and losing streak history',
  'Long versus short and position-size analysis',
];

const BANDS = [
  {
    icon: CalendarDays,
    eyebrow: 'Calendar',
    title: 'A month you can actually work in',
    body: 'Net P&L, trade count, review state and screenshot count live on the day. The selected-day panel keeps the review, trades and images in one workflow.',
    points: ['Restrained green, red and flat-day tints', 'Screenshots linked to the day’s trades', 'Account and instrument names never hidden'],
  },
  {
    icon: BarChart3,
    eyebrow: 'Analytics',
    title: 'The number, then the evidence',
    body: 'Every breakdown carries its sample size. Open a category to see the trades behind the statistic instead of treating a four-trade result as a finding.',
    points: ['Equity and drawdown in realised P&L', 'Weekday × hour heatmap', 'No invented MAE, MFE or market candles'],
  },
  {
    icon: RefreshCw,
    eyebrow: 'Data flow',
    title: 'One entry, every view',
    body: 'A saved trade updates the calendar, ledger, review summary and analytics. Imports preserve the original source rows and can be reversed without touching unrelated trades.',
    points: ['Execution-level or completed-trade CSV', 'Duplicate and overlap review before commit', 'Atomic batch undo with original rows retained'],
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-[color:var(--color-line-soft)] pb-6">
        <SectionHeading
          as="h1"
          eyebrow="Product"
          title="One workspace for the whole trading loop"
          description="Log a trade once. It appears in your calendar, ledger, analytics, reviews and export without a second entry."
        />
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/register">Start free trial</ButtonLink>
          <ButtonLink href="/pricing" variant="secondary">
            See pricing
          </ButtonLink>
        </div>
      </div>

      <section className="py-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[color:var(--color-ink)]">Module catalogue</h2>
            <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
              Twelve modules, both plans, one journal.
            </p>
          </div>
          <Badge tone="info">No feature tiers</Badge>
        </div>

        <div className="overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
          <div className="hidden grid-cols-[1fr_1fr] border-b border-[color:var(--color-line-soft)] px-4 py-2 text-[10.5px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)] md:grid">
            <span>Module</span>
            <span>What it does</span>
          </div>
          <div className="grid md:grid-cols-2">
            {MODULES.map((module) => (
              <div
                key={module.name}
                className="grid gap-1 border-b border-[color:var(--color-line-soft)] px-4 py-3.5 last:border-b-0 md:grid-cols-[1.2fr_1.8fr] md:gap-4 md:border-r md:[&:nth-child(2n)]:border-r-0 md:[&:nth-last-child(-n+2)]:border-b-0"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded border border-[color:var(--color-line)] bg-[color:var(--color-canvas)] text-[color:var(--color-blue-300)]">
                    <module.icon size={12} />
                  </span>
                  <div>
                    <h3 className="text-[12.5px] font-medium text-[color:var(--color-ink)]">{module.name}</h3>
                    <p className="mt-0.5 text-[10.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
                      {module.group}
                    </p>
                  </div>
                </div>
                <p className="pl-8 text-[11.5px] leading-relaxed text-[color:var(--color-muted)] md:pl-0">{module.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 border-y border-[color:var(--color-line-soft)] py-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <Badge tone="info">Analytics</Badge>
          <h2 className="mt-3 text-[22px] font-semibold tracking-tight text-[color:var(--color-ink)]">
            Every statistic states its sample
          </h2>
          <p className="mt-2 max-w-lg text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
            A profit factor from four trades is not a finding. Each figure in the Performance Lab shows the trade
            count behind it, and breakdowns are sorted by net P&L rather than presented as conclusions.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/register">Start your free trial</ButtonLink>
            <ButtonLink href="/pricing" variant="secondary">
              See pricing
            </ButtonLink>
          </div>
          <div className="mt-5 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
            {[
              { icon: LineChart, text: 'Charts render from your data only — never placeholder series.' },
              { icon: BrainCircuit, text: 'Psychology fields stay optional; correlations appear only when both sides have data.' },
              { icon: RefreshCw, text: 'Recomputed on every request so an edit updates every view.' },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-2.5 py-2.5">
                <item.icon size={14} className="mt-0.5 shrink-0 text-[color:var(--color-blue-300)]" />
                <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
          <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-2.5">
            <p className="text-[11px] font-medium text-[color:var(--color-ink)]">Performance Lab output</p>
            <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">sample sizes shown</span>
          </div>
          <div className="grid gap-x-5 gap-y-0 p-4 sm:grid-cols-2">
            {ANALYTICS.map((item) => (
              <div key={item} className="flex items-start gap-2 border-b border-[color:var(--color-line-soft)] py-2 last:border-b-0">
                <Check size={11} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                <span className="text-[11px] leading-relaxed text-[color:var(--color-muted)]">{item}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-[color:var(--color-line-soft)] px-4 py-2 text-[10px] text-[color:var(--color-muted-dim)]">
            Illustrative capability list. Real output depends on the trades you record.
          </div>
        </div>
      </section>

      <section className="py-8">
        <div className="grid gap-0 divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
          {BANDS.map((band, index) => (
            <div key={band.title} className="grid gap-5 py-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[color:var(--color-muted-dim)]">0{index + 1}</span>
                  <band.icon size={14} className="text-[color:var(--color-blue-300)]" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-blue-300)]">
                    {band.eyebrow}
                  </span>
                </div>
                <h2 className="mt-2 text-[18px] font-semibold tracking-tight text-[color:var(--color-ink)]">{band.title}</h2>
                <p className="mt-1.5 max-w-lg text-[12px] leading-relaxed text-[color:var(--color-muted)]">{band.body}</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {band.points.map((point) => (
                  <div key={point} className="border-t border-[color:var(--color-line)] pt-2">
                    <p className="text-[10.5px] leading-relaxed text-[color:var(--color-muted)]">{point}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[color:var(--color-blue-300)]">
              Workspace captures
            </p>
            <h2 className="mt-1 text-[18px] font-semibold tracking-tight text-[color:var(--color-ink)]">
              Inside the GLACIER glass workspace
            </h2>
          </div>
          <span className="text-[11px] text-[color:var(--color-muted-dim)]">
            Synthetic demo dataset · actual rendered routes
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { src: '/previews/dashboard-glacier.png', title: 'Command Center', note: 'KPI summary, equity pulse, today’s review status and floating dock.' },
            { src: '/previews/calendar-glacier.png', title: 'Trading Calendar', note: 'Session-grouped month grid with day P&L, review state and trade panel.' },
            { src: '/previews/analytics-glacier.png', title: 'Performance Lab', note: 'Cross-asset breakdowns, sample sizes, drawdown and weekday × hour heatmap.' },
          ].map((shot) => (
            <figure key={shot.src} className="surface overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shot.src}
                alt={`${shot.title} in GLACIER glass theme`}
                className="aspect-[16/10] w-full border-b border-[color:var(--color-line-soft)] object-cover object-top"
              />
              <figcaption className="p-3.5">
                <p className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">{shot.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{shot.note}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="grid gap-0 overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] sm:grid-cols-3">
        {[
          { icon: BarChart3, title: 'Built for volume', body: 'Pagination and indexed queries keep large histories usable.' },
          { icon: Layers, title: 'No feature tiers', body: 'Every module is included in both plans.' },
          { icon: ShieldCheck, title: 'Private by default', body: 'Attachments live behind private, expiring links.' },
        ].map((item) => (
          <div key={item.title} className="border-b border-[color:var(--color-line-soft)] p-4 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
            <item.icon size={14} className="text-[color:var(--color-blue-300)]" />
            <h3 className="mt-2 text-[12px] font-medium text-[color:var(--color-ink)]">{item.title}</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
