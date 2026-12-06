'use client';

import * as React from 'react';
import { Activity, Bell, ChevronDown, ChevronUp, Download, Trash2, TrendingUp } from 'lucide-react';
import { cn, money } from '@/lib/utils';

export type TerminalTab = 'positions' | 'orders' | 'history' | 'analytics' | 'alerts';

export interface TerminalTrade {
  id: string;
  side: 'long' | 'short';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: number;
  exitTime: number;
  pnlUsd: number;
  reason: string;
}

export interface TerminalOrder {
  id: string;
  side: 'long' | 'short';
  type: 'limit' | 'stop';
  price: number;
  qty: number;
}

export interface TerminalPosition {
  side: 'long' | 'short';
  qty: number;
  entryPrice: number;
  slPrice: number | null;
  tpPrice: number | null;
}

export interface TerminalAlert {
  id: string;
  price: number;
  condition: 'above' | 'below';
  triggered: boolean;
}

export const BacktestTerminalDrawer = React.memo(function BacktestTerminalDrawer({
  currency,
  symbol,
  currentPrice,
  startingBalance,
  position,
  unrealizedPnl,
  pendingOrders,
  trades,
  alerts,
  onMoveSlBe,
  onPartialClose,
  onReverse,
  onFlatten,
  onCancelOrder,
  onDeleteAlert,
  onExportCsv,
  fmtTime,
}: {
  currency: string;
  symbol: string;
  currentPrice: number;
  startingBalance: number;
  position: TerminalPosition | null;
  unrealizedPnl: number;
  pendingOrders: TerminalOrder[];
  trades: TerminalTrade[];
  alerts: TerminalAlert[];
  onMoveSlBe: () => void;
  onPartialClose: () => void;
  onReverse: () => void;
  onFlatten: () => void;
  onCancelOrder: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onExportCsv: () => void;
  fmtTime: (ts: number) => string;
}) {
  const [tab, setTab] = React.useState<TerminalTab>('analytics');
  const [collapsed, setCollapsed] = React.useState(false);

  const analytics = React.useMemo(() => {
    const wins = trades.filter((t) => t.pnlUsd > 0);
    const losses = trades.filter((t) => t.pnlUsd < 0);
    const grossWin = wins.reduce((s, t) => s + t.pnlUsd, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnlUsd, 0));
    const netPnl = trades.reduce((s, t) => s + t.pnlUsd, 0);
    const winRate = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
    const pf = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99.9 : 0;
    const avgWin = wins.length > 0 ? grossWin / wins.length : 0;
    const avgLoss = losses.length > 0 ? grossLoss / losses.length : 0;
    const expectancy = trades.length > 0 ? netPnl / trades.length : 0;
    const bestTrade = trades.length > 0 ? Math.max(...trades.map((t) => t.pnlUsd)) : 0;
    const worstTrade = trades.length > 0 ? Math.min(...trades.map((t) => t.pnlUsd)) : 0;

    let eq = startingBalance;
    let peak = startingBalance;
    let maxDd = 0;
    const curve = [startingBalance];
    for (const t of [...trades].reverse()) {
      eq += t.pnlUsd;
      if (eq > peak) peak = eq;
      const dd = peak - eq;
      if (dd > maxDd) maxDd = dd;
      curve.push(eq);
    }

    const longTrades = trades.filter((t) => t.side === 'long');
    const shortTrades = trades.filter((t) => t.side === 'short');
    const longPnl = longTrades.reduce((s, t) => s + t.pnlUsd, 0);
    const shortPnl = shortTrades.reduce((s, t) => s + t.pnlUsd, 0);

    let maxWinStreak = 0;
    let maxLossStreak = 0;
    let curW = 0;
    let curL = 0;
    for (const t of [...trades].reverse()) {
      if (t.pnlUsd > 0) {
        curW++;
        curL = 0;
        if (curW > maxWinStreak) maxWinStreak = curW;
      } else if (t.pnlUsd < 0) {
        curL++;
        curW = 0;
        if (curL > maxLossStreak) maxLossStreak = curL;
      }
    }

    return {
      wins: wins.length,
      losses: losses.length,
      netPnl,
      winRate,
      pf,
      avgWin,
      avgLoss,
      expectancy,
      bestTrade,
      worstTrade,
      maxDd,
      curve,
      longCount: longTrades.length,
      shortCount: shortTrades.length,
      longPnl,
      shortPnl,
      maxWinStreak,
      maxLossStreak,
    };
  }, [trades, startingBalance]);

  const equitySvgPoints = React.useMemo(() => {
    const pts = analytics.curve;
    if (pts.length < 2) return '';
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(1, max - min);
    return pts
      .map((val, i) => {
        const x = (i / (pts.length - 1)) * 320;
        const y = 72 - ((val - min) / span) * 60 - 6;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [analytics.curve]);

  return (
    <div className="sl-win-secondary mt-3 rounded-2xl border border-[color:var(--color-line)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'positions', label: `Positions (${position ? 1 : 0})` },
              { id: 'orders', label: `Orders (${pendingOrders.length})` },
              { id: 'history', label: `History (${trades.length})` },
              { id: 'analytics', label: 'Analytics & Equity' },
              { id: 'alerts', label: `Alerts (${alerts.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setCollapsed(false);
              }}
              className={cn(
                'rounded-xl px-2.5 py-1 text-[11px] font-semibold transition',
                tab === item.id && !collapsed
                  ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                  : 'text-[color:var(--color-muted)] hover:bg-current/5 hover:text-[color:var(--color-ink)]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {trades.length > 0 ? (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1 rounded-xl border border-[color:var(--color-line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--color-ink)] hover:bg-current/5"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          ) : null}
          <button
            type="button"
            aria-label={collapsed ? 'Expand terminal drawer' : 'Collapse terminal drawer'}
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-xl border border-[color:var(--color-line)] p-1 text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="mt-3 border-t border-[color:var(--color-line)] pt-3 text-[11.5px]">
          {tab === 'positions' ? (
            position ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface)]/40 p-2.5">
                <div className="flex flex-wrap items-center gap-4 font-mono">
                  <span
                    className={cn(
                      'rounded px-2 py-0.5 text-[10.5px] font-bold uppercase',
                      position.side === 'long' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-rose-500/20 text-rose-500'
                    )}
                  >
                    {position.side} {position.qty} {symbol}
                  </span>
                  <span>Entry: {position.entryPrice.toFixed(2)}</span>
                  <span>Mark: {currentPrice.toFixed(2)}</span>
                  <span>SL: {position.slPrice != null ? position.slPrice.toFixed(2) : '—'}</span>
                  <span>TP: {position.tpPrice != null ? position.tpPrice.toFixed(2) : '—'}</span>
                  <span className={cn('font-bold', unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
                    {money(unrealizedPnl, currency, true)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={onMoveSlBe} className="rounded-lg border border-[color:var(--color-line)] px-2 py-1 text-[10.5px] font-semibold hover:bg-current/5">
                    Move SL to BE
                  </button>
                  <button type="button" onClick={onPartialClose} className="rounded-lg border border-[color:var(--color-line)] px-2 py-1 text-[10.5px] font-semibold hover:bg-current/5">
                    Close 50%
                  </button>
                  <button type="button" onClick={onReverse} className="rounded-lg border border-[color:var(--color-line)] px-2 py-1 text-[10.5px] font-semibold hover:bg-current/5">
                    Reverse
                  </button>
                  <button type="button" onClick={onFlatten} className="rounded-lg bg-rose-500 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-rose-600">
                    Flatten
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-3 text-center text-[color:var(--color-muted)]">No open position. Right-click chart or use Scalp DOM to enter.</div>
            )
          ) : null}

          {tab === 'orders' ? (
            pendingOrders.length > 0 ? (
              <div className="space-y-1.5 font-mono">
                {pendingOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-xl border border-[color:var(--color-line)] px-3 py-1.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className={o.side === 'long' ? 'font-bold text-emerald-500' : 'font-bold text-rose-500'}>
                        {o.side.toUpperCase()} {o.type.toUpperCase()}
                      </span>
                      <span>
                        {o.qty} {symbol} @ {o.price.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-[color:var(--color-muted)]">
                        ({Math.abs(o.price - currentPrice).toFixed(2)} pts away)
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Cancel ${o.side} ${o.type} order`}
                      onClick={() => onCancelOrder(o.id)}
                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-3 text-center text-[color:var(--color-muted)]">No working limit/stop orders.</div>
            )
          ) : null}

          {tab === 'history' ? (
            trades.length > 0 ? (
              <div className="max-h-52 overflow-y-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-[color:var(--color-line)] text-[10px] uppercase text-[color:var(--color-muted)]">
                    <tr>
                      <th className="py-1.5 pr-2">Side</th>
                      <th className="py-1.5 pr-2">Qty</th>
                      <th className="py-1.5 pr-2">Entry</th>
                      <th className="py-1.5 pr-2">Exit</th>
                      <th className="py-1.5 pr-2">Exit Time</th>
                      <th className="py-1.5 pr-2">Reason</th>
                      <th className="py-1.5 text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[color:var(--color-line-soft)]">
                    {trades.map((t) => (
                      <tr key={t.id}>
                        <td className={cn('py-1.5 pr-2 font-bold uppercase', t.side === 'long' ? 'text-emerald-500' : 'text-rose-500')}>
                          {t.side}
                        </td>
                        <td className="py-1.5 pr-2">{t.qty}</td>
                        <td className="py-1.5 pr-2">{t.entryPrice.toFixed(2)}</td>
                        <td className="py-1.5 pr-2">{t.exitPrice.toFixed(2)}</td>
                        <td className="py-1.5 pr-2 text-[10px] text-[color:var(--color-muted)]">{fmtTime(t.exitTime)}</td>
                        <td className="py-1.5 pr-2 text-[10px]">{t.reason}</td>
                        <td className={cn('py-1.5 text-right font-bold', t.pnlUsd >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
                          {money(t.pnlUsd, currency, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-3 text-center text-[color:var(--color-muted)]">No closed trades yet in this replay session.</div>
            )
          ) : null}

          {tab === 'analytics' ? (
            <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Net P&amp;L</div>
                  <div className={cn('font-mono text-[13px] font-bold', analytics.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
                    {money(analytics.netPnl, currency, true)}
                  </div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Win Rate</div>
                  <div className="font-mono text-[13px] font-bold">
                    {analytics.winRate.toFixed(1)}% ({analytics.wins}W/{analytics.losses}L)
                  </div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Profit Factor</div>
                  <div className="font-mono text-[13px] font-bold">{analytics.pf.toFixed(2)}</div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Expectancy</div>
                  <div className="font-mono text-[13px] font-bold">{money(analytics.expectancy, currency, true)}</div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Avg Win</div>
                  <div className="font-mono text-[12px] font-semibold text-emerald-500">{money(analytics.avgWin, currency, true)}</div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Avg Loss</div>
                  <div className="font-mono text-[12px] font-semibold text-rose-500">-{money(analytics.avgLoss, currency, false)}</div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Max Drawdown</div>
                  <div className="font-mono text-[12px] font-semibold text-amber-500">-{money(analytics.maxDd, currency, false)}</div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Best / Worst</div>
                  <div className="font-mono text-[11px] font-semibold">
                    {money(analytics.bestTrade, currency, true)} / {money(analytics.worstTrade, currency, true)}
                  </div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Long ({analytics.longCount})</div>
                  <div className={cn('font-mono text-[12px] font-semibold', analytics.longPnl >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
                    {money(analytics.longPnl, currency, true)}
                  </div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Short ({analytics.shortCount})</div>
                  <div className={cn('font-mono text-[12px] font-semibold', analytics.shortPnl >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
                    {money(analytics.shortPnl, currency, true)}
                  </div>
                </div>
                <div className="rounded-xl border border-[color:var(--color-line)] p-2">
                  <div className="text-[10px] text-[color:var(--color-muted)]">Win / Loss Streak</div>
                  <div className="font-mono text-[12px] font-semibold">
                    {analytics.maxWinStreak}W / {analytics.maxLossStreak}L
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[color:var(--color-line)] p-2.5">
                <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold text-[color:var(--color-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                    Session Equity Curve
                  </span>
                  <span className="font-mono">
                    {money(analytics.curve[analytics.curve.length - 1] ?? startingBalance, currency, false)}
                  </span>
                </div>
                {equitySvgPoints ? (
                  <svg viewBox="0 0 320 72" className="h-20 w-full overflow-visible">
                    <polyline
                      fill="none"
                      stroke={analytics.netPnl >= 0 ? '#10b981' : '#f43f5e'}
                      strokeWidth="2.2"
                      points={equitySvgPoints}
                    />
                  </svg>
                ) : (
                  <div className="flex h-20 items-center justify-center text-[11px] text-[color:var(--color-muted)]">
                    <Activity className="mr-1.5 h-3.5 w-3.5" />
                    Close 1+ trades to plot equity curve
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {tab === 'alerts' ? (
            alerts.length > 0 ? (
              <div className="space-y-1.5 font-mono">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-xl border border-[color:var(--color-line)] px-3 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <Bell className={cn('h-3.5 w-3.5', a.triggered ? 'text-amber-500' : 'text-sky-500')} />
                      <span>
                        {symbol} {a.condition === 'above' ? '≥' : '≤'} {a.price.toFixed(2)}
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase',
                          a.triggered ? 'bg-amber-500/20 text-amber-500' : 'bg-sky-500/15 text-sky-500'
                        )}
                      >
                        {a.triggered ? 'Triggered' : 'Active'}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete alert at ${a.price.toFixed(2)}`}
                      onClick={() => onDeleteAlert(a.id)}
                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-3 text-center text-[color:var(--color-muted)]">
                No price alerts set. Right-click anywhere on the chart and choose &ldquo;Add Alert at Price&rdquo;.
              </div>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
