'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, Filter, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import { ECONOMIC_EVENTS, type EconomicEvent } from '@/lib/economic-calendar';
import { computeNewsDayComparison, type IntelligenceTrade } from '@/lib/journal-intelligence';
import { money } from '@/lib/utils';

type CategoryFilter = 'all' | 'high' | EconomicEvent['category'];

const FILTER_OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Releases' },
  { id: 'high', label: 'High Impact' },
  { id: 'Inflation', label: 'Inflation' },
  { id: 'Rates', label: 'Rates / FOMC' },
  { id: 'Employment', label: 'Employment' },
  { id: 'Growth', label: 'Growth' },
];

export function EconomicCalendarClient({
  trades,
  todayKey,
}: {
  trades: IntelligenceTrade[];
  todayKey: string;
}) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [showPast, setShowPast] = useState(true);

  const comparison = useMemo(() => computeNewsDayComparison(trades), [trades]);

  const pnlByDate = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; wins: number }>();
    for (const t of trades) {
      const prev = map.get(t.dateKey) ?? { pnl: 0, count: 0, wins: 0 };
      prev.pnl += t.netPnl;
      prev.count += 1;
      if (t.netPnl > 0) prev.wins += 1;
      map.set(t.dateKey, prev);
    }
    return map;
  }, [trades]);

  const filteredEvents = useMemo(() => {
    return ECONOMIC_EVENTS.filter((ev) => {
      if (!showPast && ev.date < todayKey) return false;
      if (filter === 'all') return true;
      if (filter === 'high') return ev.impact === 'high';
      return ev.category === filter;
    });
  }, [filter, showPast, todayKey]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<string, EconomicEvent[]>();
    for (const ev of filteredEvents) {
      const monthKey = ev.date.slice(0, 7);
      const list = groups.get(monthKey) ?? [];
      list.push(ev);
      groups.set(monthKey, list);
    }
    return Array.from(groups.entries());
  }, [filteredEvents]);

  return (
    <div className="space-y-4">
      {/* News vs Normal Days Correlation Summary */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="spatial-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              High-Impact News Days
            </span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              comparison.newsPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {comparison.newsPnl >= 0 ? '+' : ''}
            {money(comparison.newsPnl)}
          </div>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            {comparison.newsTrades} trades · {comparison.newsWinRate.toFixed(0)}% win rate
          </p>
        </div>

        <div className="spatial-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[color:var(--color-muted)]">
              Normal Sessions
            </span>
            <CalendarDays className="h-4 w-4 text-[color:var(--color-muted)]" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              comparison.normalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {comparison.normalPnl >= 0 ? '+' : ''}
            {money(comparison.normalPnl)}
          </div>
          <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
            {comparison.normalTrades} trades · {comparison.normalWinRate.toFixed(0)}% win rate
          </p>
        </div>

        <div className="spatial-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[color:var(--color-muted)]">
              Macro Edge Guidance
            </span>
            {comparison.newsPnl >= comparison.normalPnl ? (
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-500" />
            )}
          </div>
          <p className="mt-2 text-[12.5px] font-medium leading-relaxed text-[color:var(--color-ink)]">
            {comparison.newsTrades === 0
              ? 'No trades recorded on FOMC/CPI/NFP days yet. Watch 08:30 EST & 14:00 EST volatility windows.'
              : comparison.newsPnl >= 0
                ? 'Your net P&L is positive on high-impact US macro days — your volatility execution is holding up.'
                : 'Your net P&L is negative on high-impact macro days — consider half-size or sitting out the first 15m.'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="spatial-glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
            <Filter className="h-3.5 w-3.5" /> Filter
          </span>
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
                filter === opt.id
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)] text-[color:var(--color-ink-soft)] hover:text-[color:var(--color-ink)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[color:var(--color-ink-soft)]">
          <input
            type="checkbox"
            checked={showPast}
            onChange={(e) => setShowPast(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-[color:var(--color-line)]"
          />
          Include past releases
        </label>
      </div>

      {/* Grouped Monthly Events */}
      <div className="space-y-4">
        {groupedByMonth.length === 0 ? (
          <div className="spatial-glass-card rounded-2xl p-8 text-center text-[13px] text-[color:var(--color-muted)]">
            No economic events match this filter.
          </div>
        ) : (
          groupedByMonth.map(([monthKey, events]) => {
            const [y, m] = monthKey.split('-').map(Number);
            const monthLabel = new Date(y, (m || 1) - 1, 1).toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            });
            return (
              <div key={monthKey} className="spatial-glass-card overflow-hidden rounded-2xl">
                <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] px-4 py-3">
                  <h2 className="text-[13.5px] font-bold text-[color:var(--color-ink)]">{monthLabel}</h2>
                  <span className="text-[11px] font-medium text-[color:var(--color-muted)]">
                    {events.length} release{events.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="divide-y divide-[color:var(--color-line-soft)]">
                  {events.map((ev) => {
                    const dayStats = pnlByDate.get(ev.date);
                    const isToday = ev.date === todayKey;
                    const isPast = ev.date < todayKey;
                    return (
                      <div
                        key={ev.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                          isToday ? 'bg-amber-500/10' : isPast ? 'opacity-80' : ''
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`inline-flex w-16 shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              ev.impact === 'high'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {ev.impact}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-semibold text-[color:var(--color-ink)]">
                                {ev.title}
                              </span>
                              <span className="rounded-md bg-[color:var(--color-surface-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[color:var(--color-muted)]">
                                {ev.category}
                              </span>
                              {isToday && (
                                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[9.5px] font-bold uppercase text-white">
                                  Today
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-[color:var(--color-muted)]">
                              <span className="tabular-nums font-medium">{ev.date}</span>
                              <span className="tabular-nums">{ev.timeEst}</span>
                              {ev.forecast && <span>Forecast: {ev.forecast}</span>}
                              {ev.previous && <span>Prev: {ev.previous}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          {dayStats ? (
                            <div>
                              <div
                                className={`text-[13px] font-bold tabular-nums ${
                                  dayStats.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                                }`}
                              >
                                {dayStats.pnl >= 0 ? '+' : ''}
                                {money(dayStats.pnl)}
                              </div>
                              <div className="text-[10.5px] text-[color:var(--color-muted)]">
                                {dayStats.count} trade{dayStats.count === 1 ? '' : 's'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[color:var(--color-muted-dim)]">No trades</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
