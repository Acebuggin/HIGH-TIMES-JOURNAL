import type { Metadata } from 'next';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Camera,
  ChevronRight,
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
import { Badge, ButtonLink, Card, SectionHeading } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Command center, trading calendar, ledger, performance lab, screenshot vault, strategy playbook, review room, import center, backtesting journal and notebook.',
};

const MODULES = [
  {
    icon: LayoutDashboard,
    name: 'Command Center',
    body: 'Today’s P&L, open risk, the current streak, review status and the last sessions at a glance. The screen you land on when you open the journal.',
  },
  {
    icon: CalendarDays,
    name: 'Trading Calendar',
    body: 'Every session as a heat-mapped cell. Click a day for its trades, notes, review and screenshot gallery without leaving the calendar.',
  },
  {
    icon: ClipboardList,
    name: 'Trade Ledger',
    body: 'A virtualised table for large histories, with filters by account, instrument, strategy, direction, grade and date. Every row opens the full trade.',
  },
  {
    icon: Gauge,
    name: 'Performance Lab',
    body: 'Equity and drawdown curves, profit factor, expectancy, R-multiples, streaks, and breakdowns by instrument, strategy, session, hour, weekday and size.',
  },
  {
    icon: Camera,
    name: 'Trade Vault',
    body: 'Per-trade screenshot galleries with categories, captions, a fullscreen viewer, zoom and a daily gallery across the whole account.',
  },
  {
    icon: Wallet,
    name: 'Account Center',
    body: 'Evaluation, funded, personal, simulated and backtest accounts with starting balance, profit target, loss limits and per-account curves.',
  },
  {
    icon: BookOpen,
    name: 'Strategy Playbook',
    body: 'Write the rules down: entry, exit, risk, confluences and a checklist. Then measure each playbook against real results.',
  },
  {
    icon: Target,
    name: 'Review Room',
    body: 'Daily, weekly and monthly reviews with plan adherence, emotional state, best setup and biggest mistake — linked to the trades they describe.',
  },
  {
    icon: Upload,
    name: 'Import Center',
    body: 'Drag in CSVs, confirm detected columns, preview every reconstructed trade, and reverse a batch if something looks wrong.',
  },
  {
    icon: History,
    name: 'Backtesting Journal',
    body: 'Keep backtest and paper results in their own accounts so simulated performance never flatters live numbers.',
  },
  {
    icon: Notebook,
    name: 'Notebook',
    body: 'Long-form notes, checklists and market observations with tags and pinning, separate from individual trade notes.',
  },
  {
    icon: ShieldCheck,
    name: 'Security and sessions',
    body: 'See every active session, revoke a device you do not recognise, change your password and export or delete your data.',
  },
];

const ANALYTICS = [
  'Cumulative equity curve with realised P&L per trade',
  'Gross and net P&L with fees separated',
  'Profit factor and expectancy with trade counts',
  'Maximum drawdown in currency and percent',
  'Win rate, average win, average loss and payoff ratio',
  'R-multiple distribution with sample size',
  'Performance by instrument and asset class',
  'Performance by strategy and by tag',
  'Performance by session, hour of entry and weekday',
  'Weekday × hour heatmap',
  'Winning and losing streak history',
  'Long versus short comparison',
  'Account comparison across firms',
  'Position size analysis',
  'Mistake frequency and cost',
  'Risk-management adherence (stop recorded, R measured)',
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <SectionHeading
        eyebrow="Modules"
        title="Twelve modules, one dataset"
        description="Everything is connected. Log a trade once and it appears in the calendar, ledger, analytics, reviews and export without a second entry."
      />

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((module) => (
          <Card key={module.name} className="p-5">
            <module.icon size={17} className="text-[color:var(--color-blue-400)]" />
            <h3 className="mt-3 text-[14px] font-semibold text-white">{module.name}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{module.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-16 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Badge tone="info">Analytics</Badge>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">Every statistic states its sample</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[color:var(--color-muted)]">
            A profit factor from four trades is not a finding. Each figure in the Performance Lab shows the trade
            count behind it, and breakdowns are sorted by net P&L rather than presented as conclusions.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/demo">Explore the analytics demo</ButtonLink>
            <ButtonLink href="/pricing" variant="secondary">
              See pricing
            </ButtonLink>
          </div>
          <div className="mt-8 space-y-3">
            {[
              { icon: LineChart, text: 'Charts render from your data only — never placeholder series.' },
              { icon: BrainCircuit, text: 'Psychology fields are optional; correlations only appear when both sides have data.' },
              { icon: RefreshCw, text: 'Recomputed on every request so an edit updates every view.' },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-2.5">
                <item.icon size={15} className="mt-0.5 text-[color:var(--color-blue-400)]" />
                <p className="text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <Card className="p-6">
          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {ANALYTICS.map((item) => (
              <div key={item} className="flex items-start gap-2 py-1">
                <ChevronRight size={13} className="mt-1 shrink-0 text-[color:var(--color-blue-400)]" />
                <span className="text-[12px] leading-relaxed text-[color:var(--color-muted)]">{item}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-16 grid gap-4 md:grid-cols-3">
        {[
          {
            icon: BarChart3,
            title: 'Built for volume',
            body: 'Server-side pagination and a virtualised ledger keep ten thousand trades responsive.',
          },
          {
            icon: Layers,
            title: 'No feature tiers',
            body: 'Every module is included in both plans. Nothing is gated behind an upgrade.',
          },
          {
            icon: ShieldCheck,
            title: 'Private by default',
            body: 'Attachments live in private storage behind signed, expiring links.',
          },
        ].map((item) => (
          <Card key={item.title}>
            <item.icon size={16} className="text-[color:var(--color-blue-400)]" />
            <h3 className="mt-3 text-[13.5px] font-semibold text-white">{item.title}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
