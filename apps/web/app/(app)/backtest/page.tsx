import type { Metadata } from 'next';
import Link from 'next/link';
import { History } from 'lucide-react';
import { Badge, ButtonLink, EmptyState } from '@/components/ui';
import { EquityChart } from '@/components/charts';
import { PageHeader, Panel, StatGrid } from '@/components/terminal/widgets';
import { BacktestReplayStudio } from '@/components/terminal/backtest-replay-studio';
import { listAvailableCmeCatalog } from '@/lib/cme-data';
import { requireUser } from '@/lib/auth/session';
import { listAccounts } from '@/lib/services/accounts';
import { listTrades } from '@/lib/services/trades';
import { equityCurve, summarize } from '@htt/analytics';
import { money, num, pct, pnlClass } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Backtesting Journal' };

export default async function BacktestPage() {
  const user = await requireUser();
  const catalog = listAvailableCmeCatalog();
  const [accounts, trades] = await Promise.all([
    listAccounts(user.id),
    listTrades(user.id, { limit: 20000 }),
  ]);

  const backtestAccounts = accounts.filter((account) => account.type === 'backtest' || account.type === 'simulated');
  const ids = new Set(backtestAccounts.map((account) => account.id));
  const simulated = trades.filter((trade) => ids.has(trade.accountId));
  const summary = summarize(simulated, user.timezone, 0, user.sessionEnd);
  const curve = equityCurve(simulated).map((point) => ({
    date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    equity: point.equity,
  }));
  const liveTrades = trades.filter((trade) => !ids.has(trade.accountId));
  const liveSummary = summarize(liveTrades, user.timezone, 0, user.sessionEnd);

  return (
    <div>
      <PageHeader
        title="Backtesting Replay Studio"
        description="Bar-by-bar CME futures candlestick replay powered by your cme-newdata pack, plus simulated books."
        actions={<ButtonLink href="/accounts" size="sm" variant="secondary">Create a backtest account</ButtonLink>}
      />

      <div className="mb-6">
        <BacktestReplayStudio catalog={catalog} currency={user.currency} />
      </div>

      {backtestAccounts.length === 0 ? (
        <EmptyState
          icon={<History size={22} />}
          title="No simulated books yet"
          description="Create an account with type Backtest or Simulated, then log or import trades against it. Its results stay separate from every live account."
          action={<ButtonLink href="/accounts" size="sm">Open Account Center</ButtonLink>}
        />
      ) : (
        <>
          <StatGrid
            items={[
              { label: 'Simulated trades', value: String(summary.count), note: `${backtestAccounts.length} book(s)` },
              { label: 'Simulated net', value: money(summary.netPnl, user.currency, true), tone: summary.netPnl >= 0 ? 'gain' : 'loss' },
              { label: 'Simulated win rate', value: pct(summary.winRate), note: `${summary.wins}W / ${summary.losses}L` },
              { label: 'Live net (for contrast)', value: money(liveSummary.netPnl, user.currency, true), note: `${liveSummary.count} live trades` },
            ]}
          />

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.45fr_1fr]">
            <Panel title="Simulated equity" description="Excludes every live account.">
              <EquityChart data={curve} height={250} />
              <div className="mt-2 flex flex-wrap gap-4 border-t border-[color:var(--color-line-soft)] pt-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
                <span>{summary.tradingDays} simulated sessions</span>
                <span>
                  Expectancy {money(summary.expectancy, user.currency, true)}
                </span>
                <span>
                  Profit factor {summary.profitFactor != null ? num(summary.profitFactor) : '—'}
                </span>
              </div>
            </Panel>

            <Panel title="Books" description="Backtest and simulated accounts only.">
              <ul className="divide-y divide-[color:var(--color-line-soft)]">
                {backtestAccounts.map((account) => {
                  const accountTrades = simulated.filter((trade) => trade.accountId === account.id);
                  const accountSummary = summarize(accountTrades, user.timezone, account.startingBalance, user.sessionEnd);
                  return (
                    <li key={account.id}>
                      <Link
                        href={`/ledger?account=${account.id}`}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:text-[color:var(--color-ink)]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] text-[color:var(--color-ink)]">{account.name}</span>
                          <span className="text-[10px] text-[color:var(--color-muted-dim)]">
                            {account.type} · {accountSummary.count} trades
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <Badge>{num(accountSummary.profitFactor ?? 0)} PF</Badge>
                          <span className={`font-mono text-[11.5px] ${pnlClass(accountSummary.netPnl)}`}>
                            {money(accountSummary.netPnl, account.currency, true)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>

          <section className="mt-4 grid gap-6 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-4 sm:grid-cols-[1.2fr_0.8fr]">
            <div>
              <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">Why keep them separate?</h2>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                A backtest has no slippage, no partial fills and perfect hindsight. Mixing simulated trades into a live
                equity curve produces a number that cannot be traded. This page reports backtest and simulated accounts
                apart; the Performance Lab follows whichever account filter you choose.
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t border-[color:var(--color-line-soft)] pt-3 text-[11px] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
              <div>
                <dt className="text-[color:var(--color-muted-dim)]">Included</dt>
                <dd className="mt-0.5 text-[color:var(--color-ink)]">Backtest + simulated</dd>
              </div>
              <div>
                <dt className="text-[color:var(--color-muted-dim)]">Excluded</dt>
                <dd className="mt-0.5 text-[color:var(--color-ink)]">Every live account</dd>
              </div>
              <div>
                <dt className="text-[color:var(--color-muted-dim)]">Record model</dt>
                <dd className="mt-0.5 text-[color:var(--color-ink)]">Account-filtered trades</dd>
              </div>
              <div>
                <dt className="text-[color:var(--color-muted-dim)]">Drill-down</dt>
                <dd className="mt-0.5 text-[color:var(--color-ink)]">Open book in ledger</dd>
              </div>
            </dl>
          </section>
        </>
      )}
    </div>
  );
}
