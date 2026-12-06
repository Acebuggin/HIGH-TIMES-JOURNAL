import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, EmptyState, Select } from '@/components/ui';
import { DrawdownChart, EquityChart, MetricRing } from '@/components/charts';
import { BreakdownTable, PageHeader, Panel, SampleNote } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { listTrades } from '@/lib/services/trades';
import { listStrategies } from '@/lib/services/strategies';
import { listAccounts } from '@/lib/services/accounts';
import { listInstruments } from '@/lib/services/instruments';
import {
  applyFilters,
  breakdown,
  drawdownSeries,
  equityCurve,
  streaks,
  summarize,
  weekdayHourMatrix,
  type Dimension,
} from '@htt/analytics';
import type { RangePreset } from '@htt/engine';
import { money, num, pct, pnlClass, cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Performance Lab' };

const RANGES: { value: RangePreset; label: string }[] = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: 'mtd', label: 'MTD' },
  { value: 'ytd', label: 'YTD' },
  { value: 'all', label: 'All' },
];

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'symbol', label: 'Instrument' },
  { value: 'assetClass', label: 'Asset class' },
  { value: 'strategy', label: 'Strategy' },
  { value: 'session', label: 'Session' },
  { value: 'weekday', label: 'Weekday' },
  { value: 'hour', label: 'Hour' },
  { value: 'direction', label: 'Direction' },
  { value: 'grade', label: 'Grade' },
  { value: 'emotion', label: 'Emotion' },
  { value: 'size', label: 'Size' },
  { value: 'duration', label: 'Duration' },
  { value: 'account', label: 'Account' },
  { value: 'rMultiple', label: 'R multiple' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; dim?: string; account?: string; symbol?: string; strategy?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const range = (RANGES.find((item) => item.value === params.range)?.value ?? '90d') as RangePreset;
  const dimension = (DIMENSIONS.find((item) => item.value === params.dim)?.value ?? 'symbol') as Dimension;
  const accountId = params.account?.trim() || 'all';
  const instrument = params.symbol?.trim() || 'all';
  const strategyId = params.strategy?.trim() || 'all';

  const [allTrades, strategies, accounts, instruments] = await Promise.all([
    listTrades(user.id, { limit: 20000 }),
    listStrategies(user.id),
    listAccounts(user.id),
    listInstruments(user.id),
  ]);

  const filtered = applyFilters(
    allTrades,
    { accountId, instrument, strategyId, range: { preset: range, from: null, to: null } },
    user.timezone,
    user.sessionEnd
  );

  const summary = summarize(filtered, user.timezone, 0, user.sessionEnd);
  const curve = equityCurve(filtered);
  const equityData = curve.map((point) => ({
    date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    equity: point.equity,
  }));
  const dd = drawdownSeries(filtered).map((point) => ({
    date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    drawdown: point.drawdown,
  }));

  const strategyNames = new Map(strategies.map((strategy) => [strategy.id, strategy.name]));
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const rows = breakdown(filtered, dimension, user.timezone, {
    strategies: strategyNames,
    accounts: accountNames,
  }, user.sessionEnd);

  const assetRows = breakdown(filtered, 'assetClass', user.timezone, {
    strategies: strategyNames,
    accounts: accountNames,
  }, user.sessionEnd);
  const streakInfo = streaks(filtered);
  const heat = weekdayHourMatrix(filtered, user.timezone, user.sessionEnd);
  const longTrades = filtered.filter((trade) => trade.direction === 'long');
  const shortTrades = filtered.filter((trade) => trade.direction === 'short');
  const longSummary = summarize(longTrades, user.timezone, 0, user.sessionEnd);
  const shortSummary = summarize(shortTrades, user.timezone, 0, user.sessionEnd);

  const stopRecorded = filtered.filter((trade) => trade.stopLoss != null).length;
  const riskAdherence = filtered.length ? stopRecorded / filtered.length : null;
  const withEmotion = filtered.filter((trade) => trade.emotion);

  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const heatMap = new Map(heat.map((cell) => [`${cell.weekday}-${cell.hour}`, cell]));
  const maxHeat = Math.max(1, ...heat.map((cell) => Math.abs(cell.pnl)));

  const symbolOptions = Array.from(
    new Set([
      ...instruments.map((item) => item.symbol),
      ...allTrades.map((trade) => trade.symbol),
    ])
  ).sort();

  const analyticsHref = (overrides: { range?: RangePreset; dim?: Dimension; account?: string; symbol?: string; strategy?: string } = {}) => {
    const query = new URLSearchParams();
    query.set('range', overrides.range ?? range);
    query.set('dim', overrides.dim ?? dimension);
    const nextAccount = overrides.account !== undefined ? overrides.account : accountId;
    const nextSymbol = overrides.symbol !== undefined ? overrides.symbol : instrument;
    const nextStrategy = overrides.strategy !== undefined ? overrides.strategy : strategyId;
    if (nextAccount && nextAccount !== 'all') query.set('account', nextAccount);
    if (nextSymbol && nextSymbol !== 'all') query.set('symbol', nextSymbol);
    if (nextStrategy && nextStrategy !== 'all') query.set('strategy', nextStrategy);
    return `/analytics?${query.toString()}`;
  };

  const hasDimensionFilters = accountId !== 'all' || instrument !== 'all' || strategyId !== 'all';

  const rangeActions = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1">
        {RANGES.map((item) => (
          <Link
            key={item.value}
            href={analyticsHref({ range: item.value })}
            className={cn(
              'inline-flex h-7 items-center rounded border px-2.5 text-[11px] transition-colors',
              range === item.value
                ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-blue-500)]/12 text-[color:var(--color-ink)]'
                : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]'
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>
      <form method="GET" action="/analytics" className="flex flex-wrap items-center gap-1.5">
        <input type="hidden" name="range" value={range} />
        <input type="hidden" name="dim" value={dimension} />
        <Select
          aria-label="Filter by account"
          name="account"
          defaultValue={accountId === 'all' ? '' : accountId}
          className="h-auto w-auto min-w-[125px] py-1 text-[11.5px] leading-tight"
        >
          <option value="">All accounts</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by instrument"
          name="symbol"
          defaultValue={instrument === 'all' ? '' : instrument}
          className="h-auto w-auto min-w-[125px] py-1 text-[11.5px] leading-tight"
        >
          <option value="">All instruments</option>
          {symbolOptions.map((symbol) => (
            <option key={symbol} value={symbol}>
              {symbol}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by strategy"
          name="strategy"
          defaultValue={strategyId === 'all' ? '' : strategyId}
          className="h-auto w-auto min-w-[125px] py-1 text-[11.5px] leading-tight"
        >
          <option value="">All strategies</option>
          {strategies.map((strategy) => (
            <option key={strategy.id} value={strategy.id}>
              {strategy.name}
            </option>
          ))}
        </Select>
        <Button type="submit" size="sm" variant="secondary" className="h-7 px-2.5 text-[11px]">
          Filter
        </Button>
        {hasDimensionFilters ? (
          <Link
            href={`/analytics?range=${range}&dim=${dimension}`}
            className="inline-flex h-7 items-center px-1.5 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            Reset
          </Link>
        ) : null}
      </form>
    </div>
  );

  if (filtered.length === 0) {
    return (
      <div>
        <PageHeader
          title="Performance Lab"
          description="No closed trades in this range."
          actions={rangeActions}
        />
        <EmptyState
          title="No trades in this range"
          description="Widen the date range, add a trade from the ledger, or import a broker CSV. The lab will populate from your actual records — it does not invent comparison data."
          action={
            <div className="flex gap-2">
              <Link href="/ledger?new=1" className="inline-flex h-8 items-center rounded bg-[color:var(--color-blue-500)] px-3 text-[11.5px] font-medium text-white hover:bg-[#1d4ed8]">
                Log a trade
              </Link>
              <Link href="/import" className="inline-flex h-8 items-center rounded border border-[color:var(--color-line)] px-3 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
                Import CSV
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Performance Lab"
        description={`${summary.count} trades · ${summary.tradingDays} sessions · ${range === 'all' ? 'all time' : range.toUpperCase()}`}
        actions={rangeActions}
      />

      <section className="grid gap-3 xl:grid-cols-[1.1fr_1.9fr]">
        <div className="surface flex items-center gap-4 p-4 sm:gap-5">
          <MetricRing
            value={summary.winRate}
            label="Win rate"
            detail={`${summary.wins}W · ${summary.losses}L`}
            size={138}
          />
          <div className="min-w-0">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.11em] text-[color:var(--color-muted-dim)]">
              Profit factor
            </p>
            <p className="mt-1 font-mono text-[36px] font-semibold leading-none tracking-tight text-[color:var(--color-ink)]">
              {summary.profitFactor != null ? num(summary.profitFactor) : '—'}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
              {summary.grossLoss > 0
                ? `${money(summary.grossProfit, user.currency)} gross profit against ${money(summary.grossLoss, user.currency)} gross loss.`
                : 'No losing trades in this range, so profit factor is undefined.'}
            </p>
            <div className="mt-3 border-t border-[color:var(--color-line-soft)] pt-2.5">
              <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">Net realised P&L</p>
              <p className={cn('mt-0.5 font-mono text-[17px] font-semibold', pnlClass(summary.netPnl))}>
                {money(summary.netPnl, user.currency, true)}
              </p>
            </div>
          </div>
        </div>

        <div className="surface p-3.5">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-4">
            {[
              {
                label: 'Expectancy',
                value: money(summary.expectancy, user.currency, true),
                note: 'per closed trade',
                tone: summary.expectancy >= 0 ? 'gain' : 'loss',
              },
              {
                label: 'Max drawdown',
                value: money(-summary.maxDrawdown, user.currency),
                note: summary.maxDrawdownPct != null ? pct(summary.maxDrawdownPct, 2) : 'realised equity',
                tone: summary.maxDrawdown > 0 ? 'loss' : 'neutral',
              },
              {
                label: 'Average R',
                value: summary.avgR != null ? `${num(summary.avgR)}R` : '—',
                note: `n=${summary.rSample} with stop`,
                tone: 'neutral',
              },
              {
                label: 'Trading days',
                value: String(summary.tradingDays),
                note: `${summary.breakeven} breakeven`,
                tone: 'neutral',
              },
            ].map((item) => (
              <div key={item.label} className="min-w-0 bg-[color:var(--color-panel)] p-3">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                  {item.label}
                </p>
                <p
                  title={item.value}
                  className={cn(
                    'mt-1 truncate font-mono text-[18px] font-semibold tracking-tight',
                    item.tone === 'gain' && 'text-[color:var(--color-gain)]',
                    item.tone === 'loss' && 'text-[color:var(--color-loss)]',
                    item.tone === 'neutral' && 'text-[color:var(--color-ink)]'
                  )}
                >
                  {item.value}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted-dim)]">{item.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-4">
            {[
              ['Gross P&L', money(summary.grossPnl, user.currency, true), `fees ${money(summary.fees, user.currency)}`],
              ['Average win', summary.avgWin != null ? money(summary.avgWin, user.currency) : '—', `${summary.wins} winning trades`],
              ['Average loss', summary.avgLoss != null ? money(-summary.avgLoss, user.currency) : '—', `${summary.losses} losing trades`],
              ['Best / worst', `${money(summary.bestTrade, user.currency)} / ${money(summary.worstTrade, user.currency)}`, 'single trades'],
            ].map(([label, value, note]) => (
              <div key={label} className="min-w-0">
                <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">{label}</p>
                <p className="mt-0.5 break-words font-mono text-[11.5px] leading-tight text-[color:var(--color-ink)]">{value}</p>
                <p className="mt-0.5 text-[10.5px] leading-tight text-[color:var(--color-muted-dim)]">{note}</p>
              </div>
            ))}
          </div>

          <p className="mt-3 border-t border-[color:var(--color-line-soft)] pt-2.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Based on {summary.count} closed trades across {summary.tradingDays} sessions · {summary.wins}W /{' '}
            {summary.losses}L / {summary.breakeven}BE · range {range === 'all' ? 'all time' : range.toUpperCase()}
          </p>
        </div>
      </section>

      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <Panel title="Equity curve" description="Realised P&L per closed trade, fees included.">
          <EquityChart data={equityData} height={220} currency={user.currency} />
          <div className="mt-3 border-t border-[color:var(--color-line-soft)] pt-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
              What this says
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Realised equity closes at{' '}
              <span className={pnlClass(summary.netPnl)}>{money(summary.netPnl, user.currency, true)}</span>{' '}
              after {summary.count} closed trades. The curve reflects realised results in exit order; it is not a
              prediction and does not mark open positions.
            </p>
          </div>
        </Panel>
        <Panel title="Drawdown" description="Distance below the running equity high.">
          <DrawdownChart data={dd} height={220} currency={user.currency} />
          <div className="mt-3 border-t border-[color:var(--color-line-soft)] pt-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
              What this says
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Maximum realised drawdown was{' '}
              <span className={summary.maxDrawdown > 0 ? 'text-[color:var(--color-loss)]' : 'text-[color:var(--color-ink)]'}>
                {money(-summary.maxDrawdown, user.currency)}
              </span>
              {summary.maxDrawdownPct != null ? ` (${pct(summary.maxDrawdownPct, 2)} of peak equity)` : ''} across{' '}
              {dd.length} plotted points. It measures closed equity, not intratrade excursion.
            </p>
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title={`Breakdown by ${DIMENSIONS.find((item) => item.value === dimension)?.label.toLowerCase()}`}
          description="Sorted by net P&L. Each row states its sample size."
          actions={
            <div className="flex flex-wrap gap-1">
              {DIMENSIONS.map((item) => (
                <Link
                  key={item.value}
                  href={analyticsHref({ dim: item.value })}
                  className={cn(
                    'rounded px-2 py-1 text-[11px]',
                    dimension === item.value
                      ? 'bg-[color:var(--color-blue-500)]/15 text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          }
        >
          <BreakdownTable rows={rows} currency={user.currency} />
          <SampleNote count={summary.count} label={`range ${range}`} />
        </Panel>

        <div className="space-y-4">
          <Panel title="Cross-asset" description="Every asset class in this range, measured with the same maths.">
            {assetRows.length === 0 ? (
              <p className="py-2 text-[11.5px] text-[color:var(--color-muted-dim)]">No trades in this range.</p>
            ) : (
              <div className="space-y-1.5">
                {assetRows.map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-2 rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] text-[color:var(--color-ink)]">{row.label}</span>
                      <span className="block text-[10.5px] text-[color:var(--color-muted-dim)]">
                        {row.count} trade{row.count === 1 ? '' : 's'} · {pct(row.winRate)} win
                      </span>
                    </span>
                    <span className={`shrink-0 font-mono text-[11.5px] ${pnlClass(row.netPnl)}`}>
                      {money(row.netPnl, user.currency, true)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Switch the breakdown below to Asset class for full profit factor and volume detail.
            </p>
          </Panel>

          <Panel title="Streaks" description="Consecutive wins and losses in exit order.">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">Current</p>
                <p className={`mt-1 text-lg font-semibold ${streakInfo.current.type === 'win' ? 'text-[color:var(--color-gain)]' : streakInfo.current.type === 'loss' ? 'text-[color:var(--color-loss)]' : 'text-[color:var(--color-ink)]'}`}>
                  {streakInfo.current.type === 'none' ? '—' : `${streakInfo.current.count} ${streakInfo.current.type}`}
                </p>
              </div>
              <div className="rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">Best win run</p>
                <p className="mt-1 text-lg font-semibold text-[color:var(--color-gain)]">{streakInfo.bestWin}</p>
              </div>
              <div className="rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">Worst loss run</p>
                <p className="mt-1 text-lg font-semibold text-[color:var(--color-loss)]">{streakInfo.worstLoss}</p>
              </div>
              <div className="rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] p-3">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">Trading days</p>
                <p className="mt-1 text-lg font-semibold text-[color:var(--color-ink)]">{summary.tradingDays}</p>
              </div>
            </div>
          </Panel>

          <Panel title="Long vs short" description="Identical maths, separate books.">
            <div className="space-y-2 text-[12px]">
              {[
                { label: 'Long', data: longSummary },
                { label: 'Short', data: shortSummary },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] px-3 py-2">
                  <span className="flex items-center gap-2">
                    <Badge tone={row.label === 'Long' ? 'gain' : 'loss'}>{row.label}</Badge>
                    <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">{row.data.count} trades</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-[10.5px] text-[color:var(--color-muted)]">{pct(row.data.winRate)}</span>
                    <span className={`font-mono ${pnlClass(row.data.netPnl)}`}>{money(row.data.netPnl, user.currency, true)}</span>
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Risk adherence" description="Measured only from data you actually entered.">
            <div className="space-y-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">Trades with a stop recorded</span>
                <span className="font-mono text-[color:var(--color-ink)]">{pct(riskAdherence)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">Trades with R measured</span>
                <span className="font-mono text-[color:var(--color-ink)]">{summary.rSample} / {summary.count}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">Trades with emotion recorded</span>
                <span className="font-mono text-[color:var(--color-ink)]">{withEmotion.length} / {summary.count}</span>
              </div>
            </div>
            {riskAdherence != null && riskAdherence < 0.8 ? (
              <p className="mt-3 border-t border-[color:var(--color-line-soft)] pt-2.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
                Most trades are missing a stop price, so R-multiple statistics describe a subset rather than the whole
                book.
              </p>
            ) : null}
          </Panel>
        </div>
      </div>

      <div className="mt-4">
        <Panel title="Weekday × hour heatmap" description="Net P&L by entry hour in your timezone. Blank cells had no trades.">
          <div className="overflow-x-auto">
            <table className="min-w-[760px] border-separate border-spacing-0.5 text-[11px]">
              <thead>
                <tr>
                  <th className="w-10" />
                  {hours.map((hour) => (
                    <th key={hour} className="text-center font-normal text-[color:var(--color-muted-dim)]">
                      {hour}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WEEKDAYS.map((weekday) => (
                  <tr key={weekday}>
                    <td className="pr-1 text-right text-[color:var(--color-muted-dim)]">{weekday}</td>
                    {hours.map((hour) => {
                      const cell = heatMap.get(`${weekday}-${hour}`);
                      const intensity = cell ? Math.min(Math.abs(cell.pnl) / maxHeat, 1) : 0;
                      return (
                        <td key={hour} title={cell ? `${weekday} ${hour}:00 · ${money(cell.pnl, user.currency)} · ${cell.trades} trades` : ''}>
                          <div
                            className="h-6 w-full rounded-[3px]"
                            style={{
                              background: !cell
                                ? 'rgba(255,255,255,0.02)'
                                : cell.pnl >= 0
                                  ? `rgba(114,199,132,${0.08 + intensity * 0.5})`
                                  : `rgba(248,113,113,${0.08 + intensity * 0.5})`,
                            }}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
            <p>Hover a cell for its net P&L and trade count. Based on {filtered.length} trades.</p>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[color:var(--color-loss)]/60" /> Loss</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[color:var(--color-gain)]/60" /> Gain</span>
              <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[color:var(--color-line-soft)]" /> No trades</span>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
