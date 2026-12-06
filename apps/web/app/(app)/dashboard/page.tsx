import type { Metadata } from 'next';
import { Notice } from '@/components/ui';
import {
  JournalDashboardClient,
  type DashboardTradeItem,
} from '@/components/terminal/journal-dashboard-client';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listStrategies } from '@/lib/services/strategies';
import { listTrades } from '@/lib/services/trades';
import { listReviews } from '@/lib/services/reviews';
import { summarize } from '@htt/analytics';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Command Center' };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; verified?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const [trades, accounts, reviews, strategies, entitlement] = await Promise.all([
    listTrades(user.id, { from: since, limit: 4000 }),
    listAccounts(user.id),
    listReviews(user.id, 'daily'),
    listStrategies(user.id),
    getEntitlement(user),
  ]);

  const summary = summarize(trades, user.timezone, 0, user.sessionEnd);
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: user.timezone });
  const reviewsThisMonth = reviews.filter((review) =>
    review.date.startsWith(todayKey.slice(0, 7)),
  ).length;
  const unreviewed = trades.filter((trade) => !trade.reviewed).length;
  const strategyNameById = new Map(strategies.map((s) => [s.id, s.name]));

  const dashboardTrades: DashboardTradeItem[] = trades.map((trade) => ({
    id: trade.id,
    accountId: trade.accountId ?? null,
    symbol: trade.symbol,
    direction: trade.direction,
    quantity: trade.quantity,
    entryPrice: trade.entryPrice,
    exitPrice: trade.exitPrice,
    exitTimeIso: new Date(trade.exitTime).toISOString(),
    dateKey: new Date(trade.exitTime).toLocaleDateString('en-CA', { timeZone: user.timezone }),
    netPnl: trade.pnlOverride ?? trade.netPnl,
    rMultiple: trade.rMultiple,
    setupName: trade.strategyId ? (strategyNameById.get(trade.strategyId) ?? null) : null,
    grade: trade.grade,
    reviewed: trade.reviewed,
  }));

  const dashboardAccounts = accounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    firm: acc.firm,
    type: acc.type,
    startingBalance: acc.startingBalance,
    profitTarget: acc.profitTarget,
    maxLoss: acc.maxLoss,
    dailyLossLimit: acc.dailyLossLimit,
    consistencyPct: acc.consistencyPct,
  }));

  const streakText =
    summary.streak.type === 'none' ? '0d' : `${summary.streak.count} ${summary.streak.type}s`;
  const initialDayNotes: Record<string, string> = {};
  for (const review of reviews) {
    if (review.notes || review.wentWell || review.lessons) {
      initialDayNotes[review.date] =
        review.notes || [review.wentWell, review.lessons].filter(Boolean).join('\n');
    }
  }

  return (
    <div>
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

      <JournalDashboardClient
        greeting={`Good ${greeting(user.timezone)}`}
        displayName={user.displayName ? user.displayName.split(' ')[0] : 'Trader'}
        currency={user.currency}
        timezone={user.timezone}
        todayKey={todayKey}
        trades={dashboardTrades}
        analyticsTrades={trades}
        strategies={strategies.map((s) => ({ id: s.id, name: s.name }))}
        sessionEnd={user.sessionEnd}
        accounts={dashboardAccounts}
        accountsCount={accounts.length}
        strategiesCount={strategies.length}
        unreviewedCount={unreviewed}
        reviewsThisMonth={reviewsThisMonth}
        streakText={streakText}
        initialDayNotes={initialDayNotes}
      />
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
