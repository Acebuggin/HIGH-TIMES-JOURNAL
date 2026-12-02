import { describe, expect, it } from 'vitest';
import { INSTRUMENTS } from '@htt/engine';
import { analyzeCsv, buildImportPreview } from '@htt/import';

const CSV = [
  'Symbol,Side,Quantity,Entry Price,Exit Price,Entry Time,Exit Time,Financing,Swap,Funding',
  'NQ,Long,1,18000,18010,2026-03-02T14:00:00.000Z,2026-03-02T14:30:00.000Z,-5,-2,-0.5',
].join('\n');

describe('signed import costs', () => {
  it('preserves CSV credits instead of clamping them to zero', () => {
    const file = { name: 'signed-costs.csv', text: CSV };
    const analysis = analyzeCsv(file);
    const preview = buildImportPreview(
      [file],
      [analysis],
      {
        accountId: '11111111-1111-4111-8111-111111111111',
        timezone: 'UTC',
        defaultFees: 0,
        strategyId: null,
        session: null,
        commissionMode: 'from-file',
      },
      INSTRUMENTS,
      new Set()
    );

    expect(preview.trades).toHaveLength(1);
    expect(preview.trades[0]).toMatchObject({ financing: -5, swap: -2, funding: -0.5 });
    expect(preview.totals.netPnl).toBe(207.5);
  });
});
