import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Camera, ClipboardList, Target } from 'lucide-react';
import { Badge, ButtonLink, Card, EmptyState, Notice } from '@/components/ui';
import { EquityChart } from '@/components/charts';
import { PageHeader, Panel, StatGrid, TradeTable } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listTrades } from '@/lib/services/trades';
import { listReviews } from '@/lib/services/reviews';
import { storageUsage } from '@/lib/services/images';
import { dailySeries, equityCurve, summarize } from '@htt/analytics';
import { bytes, formatDate, money, num, pct, pnlClass } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Command Center' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; verified?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
  const [trades, accounts, reviews, usage, entitlement] = await Promise.all([
    listTrades(user.id, { from: since, limit: 4000 }),
    listAccounts(user.id),
    listReviews(user.id, 'daily'),
    storageUsage(user.id),
    getEntitlement(user),
  ]);

  const summary = summarize(trades, user.timezone, 0, user.sessionEnd);
  const curve = equityCurve(trades);
  const days = dailySeries(trades, user.timezone, user.sessionEnd);
  const chart = curve.map((point) => ({
    date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    equity: point.equity,
  }));

  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: user.timezone });
  const todayReview = reviews.find((review) => review.date === todayKey);
  const reviewsThisMonth = reviews.filter((review) => review.date.startsWith(todayKey.slice(0, 7))).length;
  const lastSessions = days.slice(-6).reverse();
  const unreviewed = trades.filter((trade) => !trade.reviewed).length;

  return (
    <div>
      <PageHeader
        title={`Good ${greeting(user.timezone)}${user.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}`}
        description={`${summary.count} closed trades in the last 120 days · ${accounts.length} account${accounts.length === 1 ? '' : 's'} · ${user.timezone}`}
        actions={
          <>
            <ButtonLink href="/ledger?new=1" size="sm">
              New trade
            </ButtonLink>
            <ButtonLink href="/import" size="sm" variant="secondary">
              Import CSV
            </ButtonLink>
          </>
        }
      />

      {params.welcome ? (
        <div className="mb-4">
          <Notice tone="success" title="Account created">
            Your journal is ready. A verification email is on its way — until you confirm the address you can keep
            using the terminal normally.
          </Notice>
        </div>
      ) : null}
      {params.verified ? (
        <div className="mb-4">
          <Notice tone="success">Email verified. Thank you.</Notice>
        </div>
      ) : null}
      {!entitlement.active ? (
        <div className="mb-4">
          <Notice tone="warn" title="Read-only mode">
            {entitlement.summary} Everything you have recorded stays visible and exportable from Settings.
          </Notice>
        </div>
      ) : null}

      <StatGrid
        items={[
          {
            label: 'Net P&L (120d)',
            value: money(summary.netPnl, user.currency, true),
            tone: summary.netPnl >= 0 ? 'gain' : 'loss',
            note: `${summary.count} trades · ${summary.tradingDays} sessions`,
          },
          {
            label: 'Win rate',
            value: pct(summary.winRate),
            note: `${summary.wins}W / ${summary.losses}L / ${summary.breakeven}BE`,
          },
          {
            label: 'Profit factor',
            value: summary.profitFactor != null ? num(summary.profitFactor) : '—',
            note: summary.profitFactor == null ? 'No losing trades in range' : 'Gross profit ÷ gross loss',
          },
          {
            label: 'Max drawdown',
            value: money(-summary.maxDrawdown, user.currency),
            tone: summary.maxDrawdown > 0 ? 'loss' : 'neutral',
            note: summary.maxDrawdownPct != null ? `${pct(summary.maxDrawdownPct, 2)} of peak equity` : 'From realised equity',
          },
        ]}
      />

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Equity curve"
          description="Realised P&L in exit order, fees included."
          actions={<Badge tone={summary.netPnl >= 0 ? 'gain' : 'loss'}>{money(summary.netPnl, user.currency, true)}</Badge>}
        >
          <EquityChart data={chart} height={250} />
        </Panel>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-white">Today</h2>
              <Badge tone={todayReview ? 'gain' : 'warn'}>{todayReview ? 'Reviewed' : 'No review'}</Badge>
            </div>
            <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">{formatDate(new Date(), user.timezone)}</p>
            <div className="mt-3 flex items-center justify-between rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2">
              <span className="text-[11.5px] text-[color:var(--color-muted)]">Today&apos;s realised</span>
              <span className={`font-mono text-[12.5px] ${pnlClass(days.find((day) => day.date === todayKey)?.pnl ?? 0)}`}>
                {money(days.find((day) => day.date === todayKey)?.pnl ?? 0, user.currency, true)}
              </span>
            </div>
            <div className="mt-3 flex gap-2">
              <Link href="/review" className="flex-1 rounded-lg border border-[color:var(--color-line)] px-3 py-2 text-center text-[11.5px] text-[color:var(--color-muted)] hover:text-white">
                Write review
              </Link>
              <Link href="/calendar" className="flex-1 rounded-lg border border-[color:var(--color-line)] px-3 py-2 text-center text-[11.5px] text-[color:var(--color-muted)] hover:text-white">
                Open calendar
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-[13px] font-semibold text-white">Process</h2>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              {[
                ['Unreviewed trades', String(unreviewed), unreviewed > 0 ? 'text-amber-300' : 'text-white'],
                ['Reviews this month', String(reviewsThisMonth), 'text-white'],
                ['Screenshots stored', String(usage.usedBytes > 0 ? '—' : '0'), 'text-white'],
                ['Storage used', `${bytes(usage.usedBytes)} / ${bytes(usage.allowanceBytes)}`, 'text-white'],
                ['Current streak', summary.streak.type === 'none' ? '—' : `${summary.streak.count} ${summary.streak.type}s`, 'text-white'],
              ].map(([label, value, tone]) => (
                <div key={label} className="flex items-center justify-between">
                  <dt className="text-[color:var(--color-muted)]">{label}</dt>
                  <dd className={`font-mono ${tone}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <Link href="/settings" className="mt-3 inline-flex items-center gap-1 text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
              Manage storage <ArrowUpRight size={12} />
            </Link>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Recent trades"
          description="The last eight closed positions."
          actions={
            <Link href="/ledger" className="text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
              Full ledger
            </Link>
          }
        >
          <TradeTable
            currency={user.currency}
            rows={[...trades]
              .sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime())
              .slice(0, 8)
              .map((trade) => ({
                id: trade.id,
                symbol: trade.symbol,
                direction: trade.direction,
                quantity: trade.quantity,
                entryPrice: trade.entryPrice,
                exitPrice: trade.exitPrice,
                exitTime: trade.exitTime,
                netPnl: trade.pnlOverride ?? trade.netPnl,
                rMultiple: trade.rMultiple,
                grade: trade.grade,
                reviewed: trade.reviewed,
                imageCount: trade.imageCount ?? 0,
                assetClass: trade.assetClass,
              }))}
          />
        </Panel>

        <Panel title="Last sessions" description="Realised P&L per trading day.">
          {lastSessions.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-[color:var(--color-muted-dim)]">No sessions yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {lastSessions.map((day) => (
                <li key={day.date}>
                  <Link
                    href={`/calendar?date=${day.date}`}
                    className="flex items-center justify-between rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2 hover:border-[color:var(--color-blue-500)]/40"
                  >
                    <span className="text-[11.5px] text-[color:var(--color-muted)]">
                      {new Date(`${day.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-[10px] text-[color:var(--color-muted-dim)]">{day.trades}t</span>
                      <span className={`font-mono text-[12px] ${pnlClass(day.pnl)}`}>{money(day.pnl, user.currency, true)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {trades.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<ClipboardList size={22} />}
            title="Your journal is empty"
            description="Log your first trade, import a broker CSV, or explore the demo to see how the terminal behaves with a populated history."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/ledger?new=1" size="sm">
                  Add a trade
                </ButtonLink>
                <ButtonLink href="/import" size="sm" variant="secondary">
                  Import CSV
                </ButtonLink>
                <ButtonLink href="/demo" size="sm" variant="ghost">
                  View demo
                </ButtonLink>
              </div>
            }
          />
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { href: '/calendar', label: 'Calendar', note: 'Day-by-day P&L, reviews and screenshots', icon: CalendarDays },
          { href: '/analytics', label: 'Performance Lab', note: 'Breakdowns with sample sizes', icon: Target },
          { href: '/vault', label: 'Trade Vault', note: 'Every screenshot in one gallery', icon: Camera },
          { href: '/accounts', label: 'Account Center', note: 'Prop firm and personal accounts', icon: ClipboardList },
        ].map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="h-full p-4 transition-colors hover:border-[color:var(--color-blue-500)]/40">
              <item.icon size={15} className="text-[color:var(--color-blue-400)]" />
              <p className="mt-2 text-[12.5px] font-medium text-white">{item.label}</p>
              <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">{item.note}</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function greeting(timezone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: timezone }).format(new Date())
  );
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}
