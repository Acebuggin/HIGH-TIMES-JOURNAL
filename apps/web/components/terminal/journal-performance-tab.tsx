'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge, EmptyState } from '@/components/ui';
import { DrawdownChart, EquityChart, MetricRing } from '@/components/charts';
import { BreakdownTable, Panel, SampleNote } from '@/components/terminal/widgets';
import { GlassSelect } from '@/components/terminal/glass-select';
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
import type { Trade } from '@htt/engine';
import { cn, money, num, pct, pnlClass } from '@/lib/utils';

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

export function JournalPerformanceTab({
  trades,
  strategies,
  accounts,
  currency,
  timezone,
  sessionEnd,
  selectedAccountId,
}: {
  trades: Trade[];
  strategies: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
  currency: string;
  timezone: string;
  sessionEnd: string;
  selectedAccountId: string;
}) {
  const [dimension, setDimension] = React.useState<Dimension>('symbol');
  const [instrument, setInstrument] = React.useState<string>('all');
  const [strategyId, setStrategyId] = React.useState<string>('all');

  const symbolOptions = React.useMemo(
    () => Array.from(new Set(trades.map((t) => t.symbol))).sort(),
    [trades]
  );

  const filtered = React.useMemo(
    () =>
      applyFilters(
        trades,
        {
          accountId: selectedAccountId,
          instrument,
          strategyId,
          range: { preset: 'all', from: null, to: null },
        },
        timezone,
        sessionEnd
      ),
    [trades, selectedAccountId, instrument, strategyId, timezone, sessionEnd]
  );

  const summary = React.useMemo(
    () => summarize(filtered, timezone, 0, sessionEnd),
    [filtered, timezone, sessionEnd]
  );
  const curve = React.useMemo(() => equityCurve(filtered), [filtered]);
  const equityData = React.useMemo(
    () =>
      curve.map((point) => ({
        date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        equity: point.equity,
      })),
    [curve]
  );
  const dd = React.useMemo(
    () =>
      drawdownSeries(filtered).map((point) => ({
        date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        drawdown: point.drawdown,
      })),
    [filtered]
  );

  const strategyNames = React.useMemo(
    () => new Map(strategies.map((s) => [s.id, s.name])),
    [strategies]
  );
  const accountNames = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const rows = React.useMemo(
    () =>
      breakdown(
        filtered,
        dimension,
        timezone,
        { strategies: strategyNames, accounts: accountNames },
        sessionEnd
      ),
    [filtered, dimension, timezone, strategyNames, accountNames, sessionEnd]
  );
  const assetRows = React.useMemo(
    () =>
      breakdown(
        filtered,
        'assetClass',
        timezone,
        { strategies: strategyNames, accounts: accountNames },
        sessionEnd
      ),
    [filtered, timezone, strategyNames, accountNames, sessionEnd]
  );
  const streakInfo = React.useMemo(() => streaks(filtered), [filtered]);
  const heat = React.useMemo(
    () => weekdayHourMatrix(filtered, timezone, sessionEnd),
    [filtered, timezone, sessionEnd]
  );

  const longSummary = React.useMemo(
    () => summarize(filtered.filter((t) => t.direction === 'long'), timezone, 0, sessionEnd),
    [filtered, timezone, sessionEnd]
  );
  const shortSummary = React.useMemo(
    () => summarize(filtered.filter((t) => t.direction === 'short'), timezone, 0, sessionEnd),
    [filtered, timezone, sessionEnd]
  );

  const stopRecorded = filtered.filter((t) => t.stopLoss != null).length;
  const riskAdherence = filtered.length ? stopRecorded / filtered.length : null;
  const withEmotion = filtered.filter((t) => t.emotion);
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const heatMap = new Map(heat.map((cell) => [`${cell.weekday}-${cell.hour}`, cell]));
  const maxHeat = Math.max(1, ...heat.map((cell) => Math.abs(cell.pnl)));

  return (
    <div className="space-y-4">
      {/* Sub-filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-2.5 backdrop-blur-md">
        <div className="text-[12px] font-medium text-[color:var(--color-muted)]">
          {summary.count} trades · {summary.tradingDays} sessions
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GlassSelect
            ariaLabel="Filter performance by instrument"
            value={instrument}
            onChange={setInstrument}
            options={[
              { value: 'all', label: 'All instruments' },
              ...symbolOptions.map((s) => ({ value: s, label: s })),
            ]}
          />
          <GlassSelect
            ariaLabel="Filter performance by strategy"
            value={strategyId}
            onChange={setStrategyId}
            options={[
              { value: 'all', label: 'All strategies' },
              ...strategies.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          {instrument !== 'all' || strategyId !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setInstrument('all');
                setStrategyId('all');
              }}
              className="rounded-full px-2.5 py-1 text-[11px] font-medium text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
            >
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No trades in this filter"
          description="Widen your account/timeframe filter, log a trade, or import a broker CSV."
          action={
            <div className="flex gap-2">
              <Link
                href="/ledger?new=1"
                className="inline-flex h-8 items-center rounded bg-[color:var(--color-blue-500)] px-3 text-[11.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                Log a trade
              </Link>
              <Link
                href="/import"
                className="inline-flex h-8 items-center rounded border border-[color:var(--color-line)] px-3 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
              >
                Import CSV
              </Link>
            </div>
          }
        />
      ) : (
        <>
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
                    ? `${money(summary.grossProfit, currency)} gross profit against ${money(summary.grossLoss, currency)} gross loss.`
                    : 'No losing trades in this range, so profit factor is undefined.'}
                </p>
                <div className="mt-3 border-t border-[color:var(--color-line-soft)] pt-2.5">
                  <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">Net realised P&amp;L</p>
                  <p className={cn('mt-0.5 font-mono text-[17px] font-semibold', pnlClass(summary.netPnl))}>
                    {money(summary.netPnl, currency, true)}
                  </p>
                </div>
              </div>
            </div>

            <div className="surface p-3.5">
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-4">
                {[
                  {
                    label: 'Expectancy',
                    value: money(summary.expectancy, currency, true),
                    note: 'per closed trade',
                    tone: summary.expectancy >= 0 ? 'gain' : 'loss',
                  },
                  {
                    label: 'Max drawdown',
                    value: money(-summary.maxDrawdown, currency),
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
                  ['Gross P&L', money(summary.grossPnl, currency, true), `fees ${money(summary.fees, currency)}`],
                  ['Average win', summary.avgWin != null ? money(summary.avgWin, currency) : '—', `${summary.wins} winning trades`],
                  ['Average loss', summary.avgLoss != null ? money(-summary.avgLoss, currency) : '—', `${summary.losses} losing trades`],
                  ['Best / worst', `${money(summary.bestTrade, currency)} / ${money(summary.worstTrade, currency)}`, 'single trades'],
                ].map(([label, value, note]) => (
                  <div key={label} className="min-w-0">
                    <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">{label}</p>
                    <p className="mt-0.5 break-words font-mono text-[11.5px] leading-tight text-[color:var(--color-ink)]">{value}</p>
                    <p className="mt-0.5 text-[10px] leading-tight text-[color:var(--color-muted-dim)]">{note}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="grid gap-3 xl:grid-cols-2">
            <Panel title="Equity curve" description="Realised P&L per closed trade, fees included.">
              <EquityChart data={equityData} height={220} currency={currency} />
            </Panel>
            <Panel title="Drawdown" description="Distance below the running equity high.">
              <DrawdownChart data={dd} height={220} currency={currency} />
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Panel
              title={`Breakdown by ${DIMENSIONS.find((item) => item.value === dimension)?.label.toLowerCase()}`}
              description="Sorted by net P&L. Each row states its sample size."
              actions={
                <div className="flex flex-wrap gap-1">
                  {DIMENSIONS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setDimension(item.value)}
                      className={cn(
                        'rounded px-2 py-1 text-[11px] transition',
                        dimension === item.value
                          ? 'bg-[color:var(--color-blue-500)]/15 font-semibold text-[color:var(--color-ink)]'
                          : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              }
            >
              <BreakdownTable rows={rows} currency={currency} />
              <SampleNote count={summary.count} label="filtered selection" />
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
                          {money(row.netPnl, currency, true)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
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
                        <span className={`font-mono ${pnlClass(row.data.netPnl)}`}>{money(row.data.netPnl, currency, true)}</span>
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
              </Panel>
            </div>
          </div>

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
                          <td key={hour} title={cell ? `${weekday} ${hour}:00 · ${money(cell.pnl, currency)} · ${cell.trades} trades` : ''}>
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
          </Panel>
        </>
      )}
    </div>
  );
}
