'use client';

import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge } from '@/components/ui';
import { cn, money, num, pct } from '@/lib/utils';
import {
  computeTradeMetrics,
  INSTRUMENTS,
  effectivePnl,
  tradeResult,
  type Trade,
} from '@htt/engine';
import { breakdown, calendarMonth, equityCurve, summarize, type Dimension } from '@htt/analytics';

const TZ = 'America/New_York';
const SYMBOLS = ['NQ', 'ES', 'MNQ', 'EURUSD', 'GC', 'AAPL', 'BTCUSD'];

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Deterministic synthetic history — clearly labelled, never presented as real. */
function buildDemoTrades(): Trade[] {
  const random = seeded(20261128);
  const trades: Trade[] = [];
  const start = new Date('2026-08-03T13:30:00Z').getTime();

  for (let index = 0; index < 132; index += 1) {
    const symbol = SYMBOLS[Math.floor(random() * SYMBOLS.length)]!;
    const instrument = INSTRUMENTS.find((item) => item.symbol === symbol)!;
    const direction = random() > 0.42 ? 'long' : 'short';
    const dayOffset = Math.floor(index * 0.72) + Math.floor(random() * 2);
    const entryTime = new Date(start + dayOffset * 86_400_000 + Math.floor(random() * 6) * 3_600_000);
    const exitTime = new Date(entryTime.getTime() + (15 + Math.floor(random() * 180)) * 60_000);

    const base = symbol === 'EURUSD' ? 1.08 : symbol === 'BTCUSD' ? 64000 : symbol === 'AAPL' ? 228 : symbol === 'GC' ? 2650 : 18000;
    const volatility = base * (0.002 + random() * 0.006);
    const move = (random() - 0.44) * volatility;
    const entryPrice = Number((base + (random() - 0.5) * volatility * 3).toFixed(symbol === 'EURUSD' ? 5 : 2));
    const exitPrice = Number((entryPrice + move * (direction === 'long' ? 1 : -1)).toFixed(symbol === 'EURUSD' ? 5 : 2));
    const quantity =
      symbol === 'EURUSD' ? Number((0.2 + random() * 1.6).toFixed(2)) : symbol === 'BTCUSD' ? Number((0.05 + random() * 0.4).toFixed(2)) : symbol === 'AAPL' ? 25 + Math.floor(random() * 150) : 1 + Math.floor(random() * 3);
    const stopLoss = direction === 'long' ? Number((entryPrice - volatility * 0.7).toFixed(4)) : Number((entryPrice + volatility * 0.7).toFixed(4));
    const fees = Number((instrument.defaultFees * quantity).toFixed(2));

    const metrics = computeTradeMetrics(
      {
        accountId: 'demo',
        symbol,
        direction,
        quantity,
        entryPrice,
        exitPrice,
        entryTime: entryTime.toISOString(),
        exitTime: exitTime.toISOString(),
        stopLoss,
        fees,
      },
      instrument
    );

    trades.push({
      id: `demo-${index}`,
      accountId: 'demo',
      symbol,
      assetClass: instrument.assetClass,
      direction,
      quantity,
      entryPrice,
      exitPrice,
      entryTime: entryTime.toISOString(),
      exitTime: exitTime.toISOString(),
      stopLoss,
      takeProfit: null,
      fees,
      grossPnl: metrics.grossPnl,
      netPnl: metrics.netPnl,
      brokerPnl: null,
      pnlOverride: null,
      points: metrics.points,
      ticks: metrics.ticks,
      riskAmount: metrics.riskAmount,
      rMultiple: metrics.rMultiple,
      fxRate: 1,
      strategyId: random() > 0.5 ? 'trend' : 'mean-reversion',
      session: ['London', 'New York AM', 'New York PM'][Math.floor(random() * 3)] ?? 'London',
      setupQuality: 1 + Math.floor(random() * 5),
      grade: ['A', 'B', 'C'][Math.floor(random() * 3)] ?? 'B',
      emotion: ['Calm', 'Focused', 'FOMO', 'Frustrated'][Math.floor(random() * 4)] ?? 'Calm',
      mistakes: random() > 0.78 ? ['Entered too early'] : [],
      lessons: '',
      tags: [],
      notes: '',
      reviewed: random() > 0.5,
      dedupeKey: `demo-${index}`,
      importBatchId: null,
      source: 'demo',
      calculatorVersion: '2.0.0',
      createdAt: exitTime.toISOString(),
      updatedAt: exitTime.toISOString(),
    });
  }
  return trades;
}

const TABS = ['Overview', 'Calendar', 'Breakdowns', 'Ledger'] as const;
type Tab = (typeof TABS)[number];

const DIMENSIONS: { key: Dimension; label: string }[] = [
  { key: 'symbol', label: 'Instrument' },
  { key: 'strategy', label: 'Strategy' },
  { key: 'session', label: 'Session' },
  { key: 'weekday', label: 'Weekday' },
  { key: 'direction', label: 'Direction' },
];

export function DemoTerminal() {
  const trades = useMemo(buildDemoTrades, []);
  const summary = useMemo(() => summarize(trades, TZ), [trades]);
  const curve = useMemo(() => equityCurve(trades), [trades]);
  const [tab, setTab] = useState<Tab>('Overview');
  const [dimension, setDimension] = useState<Dimension>('symbol');
  const [month, setMonth] = useState({ year: 2026, month: 9 });

  const calendar = useMemo(
    () => calendarMonth(trades, month.year, month.month, TZ, []),
    [trades, month]
  );
  const rows = useMemo(() => breakdown(trades, dimension, TZ), [trades, dimension]);
  const chartData = curve.map((point) => ({
    date: new Date(point.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    equity: point.equity,
  }));

  const monthLabel = new Date(month.year, month.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="surface overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-line-soft)] px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[color:var(--color-blue-400)]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
            Demo terminal
          </span>
          <Badge tone="warn">Synthetic data</Badge>
        </div>
        <p className="text-[11px] text-[color:var(--color-muted-dim)]">
          {trades.length} generated trades · not a customer account
        </p>
      </div>

      <div className="flex gap-1 border-b border-[color:var(--color-line-soft)] px-3 py-2">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors',
              tab === item ? 'bg-white/[0.08] text-white' : 'text-[color:var(--color-muted)] hover:text-white'
            )}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="p-4 sm:p-5">
        {tab === 'Overview' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Net P&L', value: money(summary.netPnl, 'USD', true), tone: summary.netPnl >= 0 ? 'gain' : 'loss' },
                { label: 'Win rate', value: pct(summary.winRate), tone: 'neutral' },
                { label: 'Profit factor', value: num(summary.profitFactor), tone: 'neutral' },
                { label: 'Max drawdown', value: money(-summary.maxDrawdown), tone: 'loss' },
              ].map((metric) => (
                <div key={metric.label} className="rounded-xl border border-[color:var(--color-line-soft)] bg-black/25 p-3">
                  <p className="text-[9px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">{metric.label}</p>
                  <p
                    className={cn(
                      'mt-1 text-lg font-semibold tnum',
                      metric.tone === 'gain' && 'text-[color:var(--color-gain)]',
                      metric.tone === 'loss' && 'text-[color:var(--color-loss)]',
                      metric.tone === 'neutral' && 'text-white'
                    )}
                  >
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="demoFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3d7bff" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#3d7bff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#141c2c" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#5f6b82' }} stroke="#1b2438" minTickGap={40} />
                  <YAxis tick={{ fontSize: 10, fill: '#5f6b82' }} stroke="#1b2438" tickFormatter={(value) => `$${Math.round(Number(value) / 100) / 10}k`} />
                  <Tooltip
                    contentStyle={{ background: '#0a0e19', border: '1px solid #1b2438', borderRadius: 10, fontSize: 12 }}
                    labelStyle={{ color: '#8894ab' }}
                    formatter={(value: unknown) => [money(Number(value), 'USD', true), 'Equity']}
                  />
                  <Area type="monotone" dataKey="equity" stroke="#5b91ff" strokeWidth={2} fill="url(#demoFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
              {[
                ['Trades', String(summary.count)],
                ['Expectancy', money(summary.expectancy, 'USD', true)],
                ['Average R', summary.avgR != null ? `${summary.avgR}R (n=${summary.rSample})` : '—'],
                ['Trading days', String(summary.tradingDays)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2">
                  <p className="text-[9px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">{label}</p>
                  <p className="mt-0.5 font-mono text-[12px] text-white">{value}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {tab === 'Calendar' ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] font-medium text-white">{monthLabel}</p>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="rounded-md border border-[color:var(--color-line)] px-2 py-1 text-[11px] text-[color:var(--color-muted)] hover:text-white"
                  onClick={() =>
                    setMonth((current) =>
                      current.month === 0 ? { year: current.year - 1, month: 11 } : { ...current, month: current.month - 1 }
                    )
                  }
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="rounded-md border border-[color:var(--color-line)] px-2 py-1 text-[11px] text-[color:var(--color-muted)] hover:text-white"
                  onClick={() =>
                    setMonth((current) =>
                      current.month === 11 ? { year: current.year + 1, month: 0 } : { ...current, month: current.month + 1 }
                    )
                  }
                >
                  Next
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="pb-1 text-center text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  {day}
                </div>
              ))}
              {Array.from({ length: new Date(month.year, month.month, 1).getDay() }).map((_, index) => (
                <div key={`pad-${index}`} />
              ))}
              {calendar.map((day) => {
                const intensity = Math.min(Math.abs(day.netPnl) / 900, 1);
                return (
                  <div
                    key={day.date}
                    className="min-h-[62px] rounded-lg border border-[color:var(--color-line-soft)] p-1.5"
                    style={{
                      background:
                        day.trades === 0
                          ? 'rgba(255,255,255,0.015)'
                          : day.netPnl >= 0
                            ? `rgba(47,212,138,${0.08 + intensity * 0.35})`
                            : `rgba(255,90,106,${0.08 + intensity * 0.35})`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[color:var(--color-muted)]">{Number(day.date.slice(8))}</span>
                      {day.trades > 0 ? (
                        <span className="text-[9px] text-[color:var(--color-muted-dim)]">{day.trades}t</span>
                      ) : null}
                    </div>
                    {day.trades > 0 ? (
                      <p
                        className={cn(
                          'mt-1 text-[10px] font-medium tnum',
                          day.netPnl >= 0 ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'
                        )}
                      >
                        {money(day.netPnl, 'USD', true)}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {tab === 'Breakdowns' ? (
          <div>
            <div className="mb-3 flex flex-wrap gap-1">
              {DIMENSIONS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setDimension(item.key)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-[11px]',
                    dimension === item.key ? 'bg-white/[0.08] text-white' : 'text-[color:var(--color-muted)] hover:text-white'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead className="border-b border-[color:var(--color-line-soft)] text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Group</th>
                    <th className="py-2 pr-3 text-right font-medium">Trades</th>
                    <th className="py-2 pr-3 text-right font-medium">Win rate</th>
                    <th className="py-2 pr-3 text-right font-medium">Net P&L</th>
                    <th className="py-2 text-right font-medium">Avg</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key} className="border-b border-white/[0.04] last:border-0">
                      <td className="py-2 pr-3 text-white">{row.label}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{row.count}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{pct(row.winRate)}</td>
                      <td
                        className={cn(
                          'py-2 pr-3 text-right font-mono',
                          row.netPnl >= 0 ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'
                        )}
                      >
                        {money(row.netPnl, 'USD', true)}
                      </td>
                      <td className="py-2 text-right font-mono text-[color:var(--color-muted)]">
                        {money(row.avgPnl, 'USD', true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[10px] text-[color:var(--color-muted-dim)]">
              Each row states its sample size. Small groups are descriptive, not conclusive.
            </p>
          </div>
        ) : null}

        {tab === 'Ledger' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[12px]">
              <thead className="border-b border-[color:var(--color-line-soft)] text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Symbol</th>
                  <th className="py-2 pr-3 font-medium">Side</th>
                  <th className="py-2 pr-3 text-right font-medium">Qty</th>
                  <th className="py-2 pr-3 text-right font-medium">Entry</th>
                  <th className="py-2 pr-3 text-right font-medium">Exit</th>
                  <th className="py-2 pr-3 text-right font-medium">R</th>
                  <th className="py-2 text-right font-medium">Net</th>
                </tr>
              </thead>
              <tbody>
                {[...trades]
                  .sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime())
                  .slice(0, 14)
                  .map((trade) => (
                    <tr key={trade.id} className="border-b border-white/[0.04] last:border-0">
                      <td className="py-2 pr-3 text-[color:var(--color-muted)]">
                        {new Date(trade.exitTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </td>
                      <td className="py-2 pr-3 font-mono text-white">{trade.symbol}</td>
                      <td className="py-2 pr-3">
                        <span className={trade.direction === 'long' ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'}>
                          {trade.direction.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{trade.quantity}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{trade.entryPrice}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">{trade.exitPrice}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                        {trade.rMultiple != null ? `${trade.rMultiple}R` : '—'}
                      </td>
                      <td
                        className={cn(
                          'py-2 text-right font-mono',
                          tradeResult(trade) === 'win' ? 'text-[color:var(--color-gain)]' : tradeResult(trade) === 'loss' ? 'text-[color:var(--color-loss)]' : 'text-[color:var(--color-muted)]'
                        )}
                      >
                        {money(effectivePnl(trade), 'USD', true)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}
