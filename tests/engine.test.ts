import { describe, expect, it } from 'vitest';
import { computeTradeMetrics, tradeDedupeKey } from '../src/shared/calc';
import { INSTRUMENTS, resolveInstrument } from '../src/shared/instruments';
import { buildImportPreview, matchExecutions, parseTimestamp } from '../src/shared/csv';
import { applyFilters, calendarMonth, summarize, tradingDayInTz } from '../src/shared/analytics';
import type { ImportFile, Instrument, Trade } from '../src/shared/types';

const nq = INSTRUMENTS.find((i) => i.symbol === 'NQ')!;
const es = INSTRUMENTS.find((i) => i.symbol === 'ES')!;

function trade(partial: Partial<Trade>): Trade {
  return {
    id: partial.id ?? 't1',
    accountId: 'acc',
    symbol: 'NQ',
    direction: 'long',
    quantity: 1,
    entryPrice: 20000,
    exitPrice: 20010,
    entryTime: '2026-01-05T14:30:00.000Z',
    exitTime: '2026-01-05T14:45:00.000Z',
    stopLoss: null,
    takeProfit: null,
    fees: 0,
    grossPnl: 200,
    netPnl: 200,
    brokerPnl: null,
    pnlOverride: null,
    points: 10,
    ticks: 40,
    riskAmount: null,
    rMultiple: null,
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
    dedupeKey: 'x',
    importBatchId: null,
    createdAt: '2026-01-05T15:00:00.000Z',
    updatedAt: '2026-01-05T15:00:00.000Z',
    ...partial,
  };
}

describe('futures calculation engine', () => {
  it('computes long NQ gross and net P&L in points and ticks', () => {
    const result = computeTradeMetrics(
      {
        accountId: 'a',
        symbol: 'NQ',
        direction: 'long',
        quantity: 2,
        entryPrice: 20000,
        exitPrice: 20010,
        entryTime: '2026-01-05T14:30:00.000Z',
        exitTime: '2026-01-05T14:45:00.000Z',
        fees: 8.4,
      },
      nq
    );
    expect(result.points).toBe(10);
    expect(result.ticks).toBe(40);
    expect(result.grossPnl).toBe(400);
    expect(result.netPnl).toBe(391.6);
  });

  it('computes short ES P&L correctly', () => {
    const result = computeTradeMetrics(
      {
        accountId: 'a',
        symbol: 'ES',
        direction: 'short',
        quantity: 1,
        entryPrice: 5000,
        exitPrice: 4990,
        entryTime: '2026-01-05T14:30:00.000Z',
        exitTime: '2026-01-05T14:45:00.000Z',
        fees: 4.2,
      },
      es
    );
    expect(result.grossPnl).toBe(500);
    expect(result.netPnl).toBe(495.8);
    expect(result.points).toBe(10);
  });

  it('computes risk amount and R multiple from the stop', () => {
    const result = computeTradeMetrics(
      {
        accountId: 'a',
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 20000,
        exitPrice: 20020,
        entryTime: '2026-01-05T14:30:00.000Z',
        exitTime: '2026-01-05T14:45:00.000Z',
        stopLoss: 19990,
        fees: 0,
      },
      nq
    );
    expect(result.riskAmount).toBe(200);
    expect(result.rMultiple).toBe(2);
  });

  it('resolves contract symbols without confusing micros and full-size', () => {
    const instruments = INSTRUMENTS;
    expect(resolveInstrument('NQZ5', instruments)?.symbol).toBe('NQ');
    expect(resolveInstrument('MNQZ5', instruments)?.symbol).toBe('MNQ');
    expect(resolveInstrument('MCL 12-25', instruments)?.symbol).toBe('MCL');
    expect(resolveInstrument('ES.Dec25', instruments)?.symbol).toBe('ES');
    expect(resolveInstrument('UNKNOWN', instruments)).toBeNull();
  });

  it('produces identical dedupe keys for identical executions', () => {
    const base = {
      accountId: 'a',
      symbol: 'NQ',
      direction: 'long' as const,
      quantity: 1,
      entryPrice: 100,
      exitPrice: 110,
      entryTime: '2026-01-05T14:30:00.000Z',
      exitTime: '2026-01-05T14:45:00.000Z',
    };
    expect(tradeDedupeKey(base)).toBe(tradeDedupeKey({ ...base }));
    expect(tradeDedupeKey(base)).not.toBe(tradeDedupeKey({ ...base, exitPrice: 111 }));
  });
});

describe('execution matching (FIFO)', () => {
  const options = {
    accountId: 'acc',
    timezone: 'America/New_York',
    defaultFees: 0,
    strategyId: null,
    session: null,
    commissionMode: 'none' as const,
  };

  function exec(side: 'long' | 'short', qty: number, price: number, time: string, fees = 0, instrument = nq) {
    return { symbol: instrument.symbol, instrument, side, quantity: qty, price, time, fees, row: 1, file: 'test.csv' };
  }

  it('matches partial fills and scaling out in FIFO order', () => {
    const result = matchExecutions(
      [
        exec('long', 2, 100, '2026-01-05T14:00:00.000Z'),
        exec('short', 1, 110, '2026-01-05T14:05:00.000Z'),
        exec('long', 1, 105, '2026-01-05T14:10:00.000Z'),
        exec('short', 2, 115, '2026-01-05T14:15:00.000Z'),
      ],
      options
    );
    expect(result.trades).toHaveLength(3);
    expect(result.trades[0]).toMatchObject({ quantity: 1, entryPrice: 100, exitPrice: 110, direction: 'long' });
    expect(result.trades[1]).toMatchObject({ quantity: 1, entryPrice: 100, exitPrice: 115 });
    expect(result.trades[2]).toMatchObject({ quantity: 1, entryPrice: 105, exitPrice: 115 });
    expect(result.open).toHaveLength(0);
  });

  it('keeps a reversal open instead of creating a completed trade', () => {
    const result = matchExecutions(
      [
        exec('long', 1, 100, '2026-01-05T14:00:00.000Z'),
        exec('short', 2, 105, '2026-01-05T14:05:00.000Z'),
      ],
      options
    );
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0]).toMatchObject({ direction: 'long', quantity: 1, entryPrice: 100, exitPrice: 105 });
    expect(result.open).toHaveLength(1);
    expect(result.open[0]).toMatchObject({ direction: 'short', quantity: 1, avgPrice: 105 });
  });

  it('allocates fees once per contract without double counting', () => {
    const result = matchExecutions(
      [
        exec('long', 2, 100, '2026-01-05T14:00:00.000Z', 4),
        exec('short', 2, 105, '2026-01-05T14:05:00.000Z', 6),
      ],
      options
    );
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0].fees).toBe(10);
  });
});

describe('CSV import preview', () => {
  const file: ImportFile = {
    name: 'trades.csv',
    text: [
      'Symbol,Side,Qty,Entry Price,Exit Price,Entry Time,Exit Time,Commission,PnL',
      'NQZ5,Buy,1,20000,20010,01/05/2026 09:30:00,01/05/2026 09:45:00,4.20,195.80',
      'NQZ5,Buy,1,20000,20010,01/05/2026 09:30:00,01/05/2026 09:45:00,4.20,195.80',
      'BADSYMBOL,Buy,1,1,2,01/05/2026 09:30:00,01/05/2026 09:45:00,0,1',
    ].join('\n'),
  };
  const mapping = {
    symbol: 'Symbol',
    side: 'Side',
    quantity: 'Qty',
    entryPrice: 'Entry Price',
    exitPrice: 'Exit Price',
    entryTime: 'Entry Time',
    exitTime: 'Exit Time',
    fees: 'Commission',
    pnl: 'PnL',
  };
  const analysis = [{ fileName: 'trades.csv', mapping, kind: 'trades' as const }];

  it('detects duplicates, reports invalid rows and keeps P&L accurate', () => {
    const preview = buildImportPreview(
      [file],
      analysis,
      { accountId: 'acc', timezone: 'America/New_York', defaultFees: 0, strategyId: null, session: null, commissionMode: 'from-file' },
      INSTRUMENTS,
      new Set()
    );
    expect(preview.trades).toHaveLength(1);
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.skippedRows).toBe(1);
    expect(preview.issues[0].severity).toBe('error');
    expect(preview.totals.count).toBe(1);
    expect(preview.trades[0].fees).toBe(4.2);
    expect(preview.trades[0].brokerPnl).toBe(195.8);
  });

  it('prevents overlapping imports from inflating trades', () => {
    const first = buildImportPreview(
      [file],
      analysis,
      { accountId: 'acc', timezone: 'America/New_York', defaultFees: 0, strategyId: null, session: null, commissionMode: 'from-file' },
      INSTRUMENTS,
      new Set()
    );
    const key = tradeDedupeKey(first.trades[0]);
    const second = buildImportPreview(
      [file],
      analysis,
      { accountId: 'acc', timezone: 'America/New_York', defaultFees: 0, strategyId: null, session: null, commissionMode: 'from-file' },
      INSTRUMENTS,
      new Set([key])
    );
    expect(second.trades).toHaveLength(0);
    expect(second.duplicates).toHaveLength(2);
  });
});

describe('timezone parsing', () => {
  it('interprets naive timestamps in the configured timezone', () => {
    const iso = parseTimestamp('01/05/2026 09:30:00', 'America/New_York');
    expect(iso).toBe('2026-01-05T14:30:00.000Z');
  });

  it('honours explicit offsets', () => {
    expect(parseTimestamp('2026-01-05T09:30:00-05:00', 'America/New_York')).toBe('2026-01-05T14:30:00.000Z');
  });
});

describe('analytics', () => {
  const trades = [
    trade({ id: 'a', netPnl: 300, grossPnl: 304.2, fees: 4.2, exitTime: '2026-01-05T15:00:00.000Z' }),
    trade({ id: 'b', netPnl: -100, grossPnl: -95.8, fees: 4.2, exitTime: '2026-01-06T15:00:00.000Z' }),
    trade({ id: 'c', netPnl: 200, grossPnl: 204.2, fees: 4.2, exitTime: '2026-01-06T16:00:00.000Z' }),
  ];

  it('computes profit factor, win rate and drawdown from realized trades', () => {
    const summary = summarize(trades, 'America/New_York');
    expect(summary.count).toBe(3);
    expect(summary.netPnl).toBe(400);
    expect(summary.wins).toBe(2);
    expect(summary.losses).toBe(1);
    expect(summary.winRate).toBeCloseTo(0.6667, 3);
    expect(summary.profitFactor).toBe(5);
    expect(summary.maxDrawdown).toBe(100);
    // +300 closed Jan 5, +100 net on Jan 6 (New York exit dates).
    expect(summary.bestDay?.date).toBe('2026-01-05');
    expect(summary.worstDay?.date).toBe('2026-01-06');
  });

  it('groups by exit date in the display timezone', () => {
    const evening = trade({
      id: 'd',
      netPnl: 50,
      exitTime: '2026-01-06T02:30:00.000Z', // Jan 5, 21:30 New York
    });
    const summary = summarize([evening], 'America/New_York');
    expect(summary.bestDay?.date).toBe('2026-01-05');
  });

  it('rolls exits after the configured session end into the next trading day', () => {
    const evening = trade({
      id: 'e',
      netPnl: 50,
      exitTime: '2026-01-06T02:30:00.000Z', // Jan 5, 21:30 New York
    });
    expect(tradingDayInTz(evening.exitTime, 'America/New_York', '17:00')).toBe('2026-01-06');
    expect(tradingDayInTz(evening.exitTime, 'America/New_York', '00:00')).toBe('2026-01-05');

    const summary = summarize([evening], 'America/New_York', 0, '17:00');
    expect(summary.bestDay?.date).toBe('2026-01-06');

    const days = calendarMonth([evening], 2026, 0, 'America/New_York', [], '17:00');
    expect(days.find((day) => day.date === '2026-01-06')?.trades).toBe(1);
    expect(days.find((day) => day.date === '2026-01-05')?.trades).toBe(0);
  });

  it('filters by account and range', () => {
    const filtered = applyFilters(
      [trade({ id: 'x', accountId: 'a1' }), trade({ id: 'y', accountId: 'a2' })],
      { accountId: 'a1', instrument: 'all', strategyId: 'all', range: { preset: 'all', from: null, to: null } },
      'America/New_York'
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('x');
  });

  it('builds a calendar month with P&L, counts and review flags', () => {
    const days = calendarMonth(trades, 2026, 0, 'America/New_York', []);
    const day5 = days.find((d) => d.date === '2026-01-05');
    const day6 = days.find((d) => d.date === '2026-01-06');
    expect(day5?.netPnl).toBe(300);
    expect(day6?.trades).toBe(2);
    expect(day6?.wins).toBe(1);
    expect(days).toHaveLength(31);
  });
});
