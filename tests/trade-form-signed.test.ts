import { describe, expect, it } from 'vitest';
import { computeTradeMetrics, INSTRUMENTS } from '@htt/engine';
import { tradeSchema } from '@htt/validation';

const ACCOUNT_ID = '11111111-1111-4111-8111-111111111111';

function form(overrides: Record<string, string> = {}) {
  return {
    accountId: ACCOUNT_ID,
    symbol: 'NQ',
    direction: 'long',
    quantity: '1',
    entryPrice: '18000',
    exitPrice: '18010',
    entryTime: '2026-03-02T14:00:00.000Z',
    exitTime: '2026-03-02T14:30:00.000Z',
    fees: '0',
    financing: '0',
    swap: '0',
    funding: '0',
    ...overrides,
  };
}

const nq = INSTRUMENTS.find((item) => item.symbol === 'NQ')!;

describe('signed trade form adjustments', () => {
  it('accepts form strings with negative financing, swap and funding', () => {
    const parsed = tradeSchema.parse(form({ financing: '-5', swap: '-2', funding: '-0.5' }));
    const metrics = computeTradeMetrics(parsed, nq);

    expect(parsed.financing).toBe(-5);
    expect(parsed.swap).toBe(-2);
    expect(parsed.funding).toBe(-0.5);
    expect(metrics.netPnl).toBe(207.5);
  });

  it('keeps charges reducing net P&L and credits increasing it', () => {
    const credit = computeTradeMetrics(
      tradeSchema.parse(form({ financing: '-5', swap: '-2', funding: '-0.5' })),
      nq
    );
    const charge = computeTradeMetrics(
      tradeSchema.parse(form({ financing: '5', swap: '2', funding: '0.5' })),
      nq
    );

    expect(credit.netPnl).toBe(207.5);
    expect(charge.netPnl).toBe(192.5);
    expect(credit.netPnl).toBeGreaterThan(charge.netPnl);
  });

  it('still treats fees as a charge only', () => {
    expect(tradeSchema.safeParse(form({ fees: '-1' })).success).toBe(false);
    expect(tradeSchema.safeParse(form({ financing: '-1000001' })).success).toBe(false);
  });
});
