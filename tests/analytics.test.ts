import { describe, expect, it } from 'vitest';
import {
  breakdown,
  calendarMonth,
  dayBuckets,
  equityCurve,
  maxDrawdown,
  summarize,
  tradingDayInTz,
} from '@htt/analytics';
import type { Trade } from '@htt/engine';

const TZ = 'America/New_York';

function makeTrade(partial: Partial<Trade> & { id: string; netPnl: number; exitTime: string }): Trade {
  return {
    accountId: 'a1',
    symbol: 'NQ',
    assetClass: 'future',
    direction: 'long',
    quantity: 1,
    entryPrice: 100,
    exitPrice: 100,
    entryTime: partial.exitTime,
    stopLoss: null,
    takeProfit: null,
    fees: 0,
    grossPnl: partial.netPnl,
    brokerPnl: null,
    pnlOverride: null,
    points: 0,
    ticks: 0,
    riskAmount: null,
    rMultiple: null,
    fxRate: 1,
    strategyId: null,
    session: null,
    setupQuality: null,
    grade: null,
    emotion: null,
    mistakes: [],
    lessons: '',
    tags: [],
    notes: '',
    reviewed: false,
    dedupeKey: partial.id,
    importBatchId: null,
    source: 'manual',
    calculatorVersion: '2.0.0',
    createdAt: partial.exitTime,
    updatedAt: partial.exitTime,
    ...partial,
  } as Trade;
}

const TRADES: Trade[] = [
  makeTrade({ id: 't1', netPnl: 500, exitTime: '2026-02-02T15:00:00.000Z' }),
  makeTrade({ id: 't2', netPnl: -200, exitTime: '2026-02-02T17:00:00.000Z' }),
  makeTrade({ id: 't3', netPnl: 300, exitTime: '2026-02-03T15:00:00.000Z' }),
  makeTrade({ id: 't4', netPnl: -100, exitTime: '2026-02-03T16:00:00.000Z' }),
  makeTrade({ id: 't5', netPnl: 0, exitTime: '2026-02-04T15:00:00.000Z' }),
];

describe('summary', () => {
  const summary = summarize(TRADES, TZ);

  it('counts wins, losses and breakeven separately', () => {
    expect(summary.count).toBe(5);
    expect(summary.wins).toBe(2);
    expect(summary.losses).toBe(2);
    expect(summary.breakeven).toBe(1);
  });

  it('computes net P&L and win rate', () => {
    expect(summary.netPnl).toBe(500);
    expect(summary.winRate).toBeCloseTo(0.4, 5);
  });

  it('computes profit factor from gross profit over gross loss', () => {
    expect(summary.grossProfit).toBe(800);
    expect(summary.grossLoss).toBe(300);
    expect(summary.profitFactor).toBeCloseTo(2.67, 2);
  });

  it('computes expectancy per trade', () => {
    expect(summary.expectancy).toBe(100);
  });

  it('computes maximum drawdown from the equity curve', () => {
    const curve = equityCurve(TRADES);
    expect(curve[curve.length - 1]!.equity).toBe(500);
    expect(maxDrawdown(curve)).toBe(200);
  });

  it('derives trading days from the timezone-aware buckets', () => {
    expect(summary.tradingDays).toBe(3);
  });
});

describe('calendar and trading day boundary', () => {
  it('groups a late exit into the next trading day when a boundary is set', () => {
    expect(tradingDayInTz('2026-02-02T22:30:00.000Z', TZ, '17:00')).toBe('2026-02-03');
    expect(tradingDayInTz('2026-02-02T15:00:00.000Z', TZ, '17:00')).toBe('2026-02-02');
    expect(tradingDayInTz('2026-02-02T22:30:00.000Z', TZ, '00:00')).toBe('2026-02-02');
  });

  it('produces one calendar cell per day of the month', () => {
    const days = calendarMonth(TRADES, 2026, 1, TZ, []);
    expect(days).toHaveLength(28);
    const second = days.find((day) => day.date === '2026-02-02');
    expect(second?.trades).toBe(2);
    expect(second?.wins).toBe(1);
  });

  it('buckets P&L by day', () => {
    const buckets = dayBuckets(TRADES, TZ);
    expect(buckets.get('2026-02-02')?.pnl).toBe(300);
  });
});

describe('breakdowns', () => {
  it('reports the sample size for every group', () => {
    const rows = breakdown(TRADES, 'direction', TZ);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.count).toBe(5);
    expect(rows[0]!.netPnl).toBe(500);
  });

  it('groups by asset class with readable labels across asset types', () => {
    const mixed = [
      ...TRADES,
      makeTrade({ id: 't7', netPnl: -50, assetClass: 'forex', symbol: 'EURUSD', exitTime: '2026-02-05T15:00:00.000Z' }),
      makeTrade({ id: 't8', netPnl: 120, assetClass: 'crypto', symbol: 'BTCUSD', exitTime: '2026-02-05T16:00:00.000Z' }),
      makeTrade({ id: 't9', netPnl: 200, assetClass: 'crypto-spot', symbol: 'ETHUSD', exitTime: '2026-02-05T17:00:00.000Z' }),
      makeTrade({ id: 't10', netPnl: -80, assetClass: 'crypto-perp', symbol: 'SOLPERP', exitTime: '2026-02-05T18:00:00.000Z' }),
    ];
    const rows = breakdown(mixed, 'assetClass', TZ);
    expect(rows.find((row) => row.key === 'future')?.label).toBe('Futures');
    expect(rows.find((row) => row.key === 'future')?.count).toBe(5);
    expect(rows.find((row) => row.key === 'forex')?.label).toBe('Forex');
    expect(rows.find((row) => row.key === 'forex')?.netPnl).toBe(-50);
    expect(rows.find((row) => row.key === 'crypto')?.label).toBe('Crypto');
    expect(rows.find((row) => row.key === 'crypto-spot')?.label).toBe('Crypto Spot');
    expect(rows.find((row) => row.key === 'crypto-perp')?.label).toBe('Crypto Derivatives');
    expect(rows.reduce((sum, row) => sum + row.count, 0)).toBe(mixed.length);
  });

  it('groups by symbol with per-group statistics', () => {
    const mixed = [
      ...TRADES,
      makeTrade({ id: 't6', netPnl: -400, symbol: 'ES', exitTime: '2026-02-05T15:00:00.000Z' }),
    ];
    const rows = breakdown(mixed, 'symbol', TZ);
    const es = rows.find((row) => row.key === 'ES');
    expect(es?.count).toBe(1);
    expect(es?.netPnl).toBe(-400);
    // No winning trades in the group: profit factor is 0, not null (null means no losing trades).
    expect(es?.profitFactor).toBe(0);
    expect(es?.winRate).toBe(0);
  });
});
