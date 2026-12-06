'use client';

import * as React from 'react';
import { Layers, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DomWorkingOrder {
  id: string;
  side: 'long' | 'short';
  type: 'limit' | 'stop';
  price: number;
  qty: number;
}

export const BacktestDomLadder = React.memo(function BacktestDomLadder({
  symbol,
  currentPrice,
  tickSize,
  qty,
  positionSide,
  positionEntry,
  pendingOrders,
  onPlaceOrder,
  onClose,
}: {
  symbol: string;
  currentPrice: number;
  tickSize: number;
  qty: number;
  positionSide: 'long' | 'short' | null;
  positionEntry: number | null;
  pendingOrders: DomWorkingOrder[];
  onPlaceOrder: (side: 'long' | 'short', type: 'limit' | 'stop', price: number) => void;
  onClose: () => void;
}) {
  const center = Math.round(currentPrice / tickSize) * tickSize;
  const levels = React.useMemo(() => {
    const out: number[] = [];
    for (let i = 10; i >= -10; i--) {
      out.push(Number((center + i * tickSize).toFixed(4)));
    }
    return out;
  }, [center, tickSize]);

  return (
    <div
      aria-label="DOM Price Ladder"
      className="flex w-52 shrink-0 flex-col rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)]/95 p-2 text-[10.5px] shadow-xl backdrop-blur-xl"
    >
      <div className="mb-1.5 flex items-center justify-between border-b border-[color:var(--color-line)] pb-1.5">
        <span className="inline-flex items-center gap-1 font-mono font-bold text-[color:var(--color-ink)]">
          <Layers className="h-3.5 w-3.5 text-sky-500" />
          DOM · {symbol}
        </span>
        <button
          type="button"
          aria-label="Close DOM ladder"
          onClick={onClose}
          className="rounded p-0.5 text-[color:var(--color-muted)] hover:bg-current/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-3 text-center font-mono text-[9.5px] font-bold uppercase tracking-wider text-[color:var(--color-muted)]">
        <span className="text-emerald-500">Bid</span>
        <span>Price</span>
        <span className="text-rose-500">Ask</span>
      </div>

      <div className="max-h-[360px] space-y-0.5 overflow-y-auto font-mono">
        {levels.map((lvl) => {
          const isLast = Math.abs(lvl - center) < tickSize * 0.25;
          const isEntry = positionEntry != null && Math.abs(lvl - positionEntry) < tickSize * 0.5;
          const buyOrders = pendingOrders.filter((o) => o.side === 'long' && Math.abs(o.price - lvl) < tickSize * 0.5);
          const sellOrders = pendingOrders.filter((o) => o.side === 'short' && Math.abs(o.price - lvl) < tickSize * 0.5);

          return (
            <div
              key={lvl}
              className={cn(
                'grid grid-cols-3 items-center gap-1 rounded px-1 py-0.5 text-[10px] tabular-nums',
                isLast && 'bg-sky-500/20 font-bold ring-1 ring-sky-500/40',
                isEntry &&
                  (positionSide === 'long'
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40'
                    : 'bg-rose-500/15 ring-1 ring-rose-500/40')
              )}
            >
              <button
                type="button"
                title={`Buy ${qty} ${lvl <= currentPrice ? 'Limit' : 'Stop'} @ ${lvl.toFixed(2)}`}
                onClick={() => onPlaceOrder('long', lvl <= currentPrice ? 'limit' : 'stop', lvl)}
                className="rounded bg-emerald-500/10 py-0.5 text-center font-semibold text-emerald-600 transition hover:bg-emerald-500/25 dark:text-emerald-400"
              >
                {buyOrders.length > 0 ? `B${buyOrders.reduce((s, o) => s + o.qty, 0)}` : 'Bid'}
              </button>

              <span className="text-center font-semibold text-[color:var(--color-ink)]">{lvl.toFixed(2)}</span>

              <button
                type="button"
                title={`Sell ${qty} ${lvl >= currentPrice ? 'Limit' : 'Stop'} @ ${lvl.toFixed(2)}`}
                onClick={() => onPlaceOrder('short', lvl >= currentPrice ? 'limit' : 'stop', lvl)}
                className="rounded bg-rose-500/10 py-0.5 text-center font-semibold text-rose-600 transition hover:bg-rose-500/25 dark:text-rose-400"
              >
                {sellOrders.length > 0 ? `S${sellOrders.reduce((s, o) => s + o.qty, 0)}` : 'Ask'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});
