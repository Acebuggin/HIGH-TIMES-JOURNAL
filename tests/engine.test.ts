import { describe, expect, it } from 'vitest';
import {
  computeTradeMetrics,
  INSTRUMENTS,
  pointValueOf,
  reconcilePnl,
  resolveInstrument,
  tradeDedupeKey,
  type Instrument,
  type TradeInput,
} from '@htt/engine';

function instrument(symbol: string): Instrument {
  const found = INSTRUMENTS.find((item) => item.symbol === symbol);
  if (!found) throw new Error(`Missing seed instrument ${symbol}`);
  return found;
}

function trade(overrides: Partial<TradeInput>): TradeInput {
  return {
    accountId: 'acct',
    symbol: 'NQ',
    direction: 'long',
    quantity: 1,
    entryPrice: 100,
    exitPrice: 100,
    entryTime: '2026-01-05T14:00:00.000Z',
    exitTime: '2026-01-05T14:30:00.000Z',
    fees: 0,
    ...overrides,
  };
}

describe('futures calculation', () => {
  it('values an E-mini Nasdaq trade at $20 per point', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18010, fees: 4.2 }),
      instrument('NQ')
    );
    expect(result.points).toBe(10);
    expect(result.ticks).toBe(40);
    expect(result.grossPnl).toBe(200);
    expect(result.netPnl).toBe(195.8);
    expect(result.basis.pointValue).toBe(20);
  });

  it('deducts financing, swap and funding as separate costs', () => {
    const result = computeTradeMetrics(
      trade({
        symbol: 'NQ',
        entryPrice: 18000,
        exitPrice: 18010,
        fees: 4.2,
        financing: 1.5,
        swap: 2,
        funding: 0.3,
      }),
      instrument('NQ')
    );
    expect(result.grossPnl).toBe(200);
    expect(result.netPnl).toBe(192);
  });

  it('treats signed financing, swap and funding as credits or charges', () => {
    const base = trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18010, fees: 4.2 });
    const credit = computeTradeMetrics(
      { ...base, financing: -10, swap: -2, funding: -0.5 },
      instrument('NQ')
    );
    const charge = computeTradeMetrics({ ...base, financing: 10, swap: 2, funding: 0.5 }, instrument('NQ'));
    const withoutAdjustments = computeTradeMetrics(base, instrument('NQ'));

    expect(withoutAdjustments.netPnl).toBe(195.8);
    // Positive values are charges; negative values are credits.
    expect(charge.netPnl).toBe(183.3);
    expect(credit.netPnl).toBe(208.3);
    expect(credit.netPnl).toBeGreaterThan(withoutAdjustments.netPnl);
    expect(charge.netPnl).toBeLessThan(withoutAdjustments.netPnl);
  });

  it('never applies full-size multipliers to micro contracts', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'MNQ', entryPrice: 18000, exitPrice: 18010, quantity: 2 }),
      instrument('MNQ')
    );
    expect(result.grossPnl).toBe(40);
  });

  it('handles shorts with the same maths', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'ES', direction: 'short', entryPrice: 5000, exitPrice: 4995 }),
      instrument('ES')
    );
    expect(result.grossPnl).toBe(250);
    expect(result.points).toBe(5);
  });

  it('derives risk and R multiple from the recorded stop', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18010, stopLoss: 17995, fees: 4.2 }),
      instrument('NQ')
    );
    expect(result.riskAmount).toBe(100);
    expect(result.rMultiple).toBe(1.96);
  });

  it('returns no R multiple when no stop was recorded', () => {
    const result = computeTradeMetrics(trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18010 }), instrument('NQ'));
    expect(result.riskAmount).toBeNull();
    expect(result.rMultiple).toBeNull();
  });
});

describe('forex calculation', () => {
  it('values one standard lot of EURUSD at $10 per pip', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'EURUSD', entryPrice: 1.085, exitPrice: 1.086, quantity: 1 }),
      instrument('EURUSD')
    );
    expect(result.grossPnl).toBe(100);
    expect(pointValueOf(instrument('EURUSD')) * (instrument('EURUSD').pipSize ?? 0)).toBe(10);
  });

  it('uses a different point value for JPY pairs', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'USDJPY', entryPrice: 150, exitPrice: 150.5, quantity: 1 }),
      instrument('USDJPY')
    );
    expect(result.grossPnl).toBe(500);
  });

  it('applies the conversion rate to a non-account currency', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'EURUSD', entryPrice: 1.085, exitPrice: 1.086, quantity: 1, fxRate: 1.25 }),
      instrument('EURUSD')
    );
    expect(result.grossPnl).toBe(125);
    expect(result.basis.fxRate).toBe(1.25);
  });
});

describe('options, equities and crypto', () => {
  it('applies the 100x contract multiplier to option premiums', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'OPT', entryPrice: 2.35, exitPrice: 3.1, quantity: 2, fees: 1.3 }),
      instrument('OPT')
    );
    expect(result.grossPnl).toBe(150);
    expect(result.netPnl).toBe(148.7);
  });

  it('values equities per share', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'AAPL', entryPrice: 220, exitPrice: 226, quantity: 150 }),
      instrument('AAPL')
    );
    expect(result.grossPnl).toBe(900);
  });

  it('supports fractional crypto size', () => {
    const result = computeTradeMetrics(
      trade({ symbol: 'BTCUSD', entryPrice: 64000, exitPrice: 65000, quantity: 0.35 }),
      instrument('BTCUSD')
    );
    expect(result.grossPnl).toBe(350);
  });
});

describe('reconciliation and identity', () => {
  it('reports a broker difference instead of overwriting it', () => {
    const result = reconcilePnl(195.8, 190);
    expect(result).not.toBeNull();
    expect(result!.difference).toBe(-5.8);
    expect(result!.matches).toBe(false);
  });

  it('treats a difference inside the tolerance as matching', () => {
    expect(reconcilePnl(195.8, 195.81)!.matches).toBe(true);
  });

  it('returns null when the broker figure is missing', () => {
    expect(reconcilePnl(100, null)).toBeNull();
  });

  it('produces a stable dedupe key for identical executions', () => {
    const a = tradeDedupeKey(trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18005 }));
    const b = tradeDedupeKey(trade({ symbol: 'NQ', entryPrice: 18000.0, exitPrice: 18005.0 }));
    const c = tradeDedupeKey(trade({ symbol: 'NQ', entryPrice: 18000, exitPrice: 18006 }));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});

describe('instrument resolution', () => {
  it('resolves contract months without collapsing micros into full size', () => {
    expect(resolveInstrument('NQZ5', INSTRUMENTS)?.symbol).toBe('NQ');
    expect(resolveInstrument('MNQ 12-25', INSTRUMENTS)?.symbol).toBe('MNQ');
    expect(resolveInstrument('ESH6', INSTRUMENTS)?.symbol).toBe('ES');
    expect(resolveInstrument('MCLZ5', INSTRUMENTS)?.symbol).toBe('MCL');
  });

  it('returns null for unknown symbols rather than guessing a specification', () => {
    expect(resolveInstrument('ZZZZ9', INSTRUMENTS)).toBeNull();
  });

  it('falls back to tick value over tick size when no point value is set', () => {
    const custom: Instrument = {
      symbol: 'X',
      name: 'Custom',
      assetClass: 'custom',
      tickSize: 0.25,
      tickValue: 2.5,
      pointValue: 0,
      currency: 'USD',
      defaultFees: 0,
      sector: '',
      isCustom: true,
    };
    expect(pointValueOf(custom)).toBe(10);
  });
});
