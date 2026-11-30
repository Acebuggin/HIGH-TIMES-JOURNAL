import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '@/components/ui';
import { DrawdownChart, EquityChart } from '@/components/charts';
import { BreakdownTable, PageHeader, Panel, SampleNote, StatGrid } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { listTrades } from '@/lib/services/trades';
import { listStrategies } from '@/lib/services/strategies';
import { listAccounts } from '@/lib/services/accounts';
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
  searchParams: Promise<{ range?: string; dim?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const range = (RANGES.find((item) => item.value === params.range)?.value ?? '90d') as RangePreset;
  const dimension = (DIMENSIONS.find((item) => item.value === params.dim)?.value ?? 'symbol') as Dimension;

  const [allTrades, strategies, accounts] = await Promise.all([
    listTrades(user.id, { limit: 20000 }),
    listStrategies(user.id),
    listAccounts(user.id),
  ]);

  const filtered = applyFilters(
    allTrades,
    { accountId: 'all', instrument: 'all', strategyId: 'all', range: { preset: range, from: null, to: null } },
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

  return (
    <div>
      <PageHeader
        title="Performance Lab"
        description={`${summary.count} trades · ${summary.tradingDays} sessions · ${range === 'all' ? 'all time' : range.toUpperCase()}`}
        actions={
          <div className="flex flex-wrap gap-1">
            {RANGES.map((item) => (
              <Link
                key={item.value}
                href={`/analytics?range=${item.value}&dim=${dimension}`}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-[11px]',
                  range === item.value
                    ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-blue-500)]/10 text-white'
                    : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-white'
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
        }
      />

      <StatGrid
        columns={5}
        items={[
          { label: 'Net P&L', value: money(summary.netPnl, user.currency, true), tone: summary.netPnl >= 0 ? 'gain' : 'loss', note: `${summary.count} trades` },
          { label: 'Gross P&L', value: money(summary.grossPnl, user.currency, true), note: `fees ${money(summary.fees, user.currency)}` },
          { label: 'Win rate', value: pct(summary.winRate), note: `${summary.wins}W / ${summary.losses}L` },
          { label: 'Profit factor', value: summary.profitFactor != null ? num(summary.profitFactor) : '—', note: `profit ${money(summary.grossProfit, user.currency)}` },
          { label: 'Expectancy', value: money(summary.expectancy, user.currency, true), note: 'per trade' },
          { label: 'Max drawdown', value: money(-summary.maxDrawdown, user.currency), tone: summary.maxDrawdown > 0 ? 'loss' : 'neutral', note: summary.maxDrawdownPct != null ? pct(summary.maxDrawdownPct, 2) : 'realised' },
          { label: 'Average win', value: summary.avgWin != null ? money(summary.avgWin, user.currency) : '—', tone: 'gain' },
          { label: 'Average loss', value: summary.avgLoss != null ? money(-summary.avgLoss, user.currency) : '—', tone: 'loss' },
          { label: 'Average R', value: summary.avgR != null ? `${num(summary.avgR)}R` : '—', note: `n=${summary.rSample} with stop` },
          { label: 'Best / worst', value: `${money(summary.bestTrade, user.currency)} / ${money(summary.worstTrade, user.currency)}`, note: 'single trades' },
        ]}
      />

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Equity curve" description="Realised P&L per closed trade, fees included.">
          <EquityChart data={equityData} height={250} />
        </Panel>
        <Panel title="Drawdown" description="Distance below the running equity high.">
          <DrawdownChart data={dd} height={250} />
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
                  href={`/analytics?range=${range}&dim=${item.value}`}
                  className={cn(
                    'rounded px-2 py-1 text-[10.5px]',
                    dimension === item.value ? 'bg-white/[0.08] text-white' : 'text-[color:var(--color-muted)] hover:text-white'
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
                    className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[11.5px] text-white">{row.label}</span>
                      <span className="block text-[9.5px] text-[color:var(--color-muted-dim)]">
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
            <p className="mt-2 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
              Switch the breakdown below to Asset class for full profit factor and volume detail.
            </p>
          </Panel>

          <Panel title="Streaks" description="Consecutive wins and losses in exit order.">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Current</p>
                <p className={`mt-1 text-lg font-semibold ${streakInfo.current.type === 'win' ? 'text-[color:var(--color-gain)]' : streakInfo.current.type === 'loss' ? 'text-[color:var(--color-loss)]' : 'text-white'}`}>
                  {streakInfo.current.type === 'none' ? '—' : `${streakInfo.current.count} ${streakInfo.current.type}`}
                </p>
              </div>
              <div className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Best win run</p>
                <p className="mt-1 text-lg font-semibold text-[color:var(--color-gain)]">{streakInfo.bestWin}</p>
              </div>
              <div className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Worst loss run</p>
                <p className="mt-1 text-lg font-semibold text-[color:var(--color-loss)]">{streakInfo.worstLoss}</p>
              </div>
              <div className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Trading days</p>
                <p className="mt-1 text-lg font-semibold text-white">{summary.tradingDays}</p>
              </div>
            </div>
          </Panel>

          <Panel title="Long vs short" description="Identical maths, separate books.">
            <div className="space-y-2 text-[12px]">
              {[
                { label: 'Long', data: longSummary },
                { label: 'Short', data: shortSummary },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2">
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
                <span className="font-mono text-white">{pct(riskAdherence)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">Trades with R measured</span>
                <span className="font-mono text-white">{summary.rSample} / {summary.count}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">Trades with emotion recorded</span>
                <span className="font-mono text-white">{withEmotion.length} / {summary.count}</span>
              </div>
            </div>
            {riskAdherence != null && riskAdherence < 0.8 ? (
              <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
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
            <table className="min-w-[760px] border-separate border-spacing-0.5 text-[9px]">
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
                            className="h-5 w-full rounded-[3px]"
                            style={{
                              background: !cell
                                ? 'rgba(255,255,255,0.02)'
                                : cell.pnl >= 0
                                  ? `rgba(47,212,138,${0.08 + intensity * 0.5})`
                                  : `rgba(255,90,106,${0.08 + intensity * 0.5})`,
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
          <p className="mt-2 text-[10px] text-[color:var(--color-muted-dim)]">
            Hover a cell for its net P&L and trade count. Based on {filtered.length} trades.
          </p>
        </Panel>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <Card className="p-6 text-center">
            <p className="text-[13px] text-white">No trades in this range</p>
            <p className="mt-1 text-[12px] text-[color:var(--color-muted)]">
              Widen the date range or add trades to populate the lab.
            </p>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
