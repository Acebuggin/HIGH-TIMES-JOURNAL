import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, type ImportOptions } from '@htt/engine';
import { analyzeCsv, buildImportPreview } from '@htt/import';
import { csvCell } from '@/lib/csv';

describe('CSV export escaping', () => {
  it('neutralises spreadsheet formula prefixes in text', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(csvCell('-2+3')).toBe("'-2+3");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('  =HYPERLINK("https://example.test")')).toBe(
      '"\'  =HYPERLINK(""https://example.test"")"'
    );
  });

  it('preserves numbers, including negative charges and credits', () => {
    expect(csvCell(-12.5)).toBe('-12.5');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(null)).toBe('');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plan, review')).toBe('"plan, review"');
    expect(csvCell('said "hold"')).toBe('"said ""hold"""');
    expect(csvCell('first\nsecond')).toBe('"first\nsecond"');
  });
});

describe('Execution CSV account routing', () => {
  it('routes execution rows to accountIdsByName when an Account column is present', () => {
    const csv = [
      'Account,Symbol,Side,Quantity,Price,Time,Fees',
      'Funded Account,ES,Buy,1,5000,2026-03-02T09:30:00Z,2.5',
      'Funded Account,ES,Sell,1,5010,2026-03-02T10:00:00Z,2.5',
      'Other Account,NQ,Buy,1,21000,2026-03-02T11:00:00Z,2.5',
      'Other Account,NQ,Sell,1,21020,2026-03-02T11:30:00Z,2.5',
    ].join('\n');

    const file = { name: 'executions.csv', text: csv };
    const analysis = analyzeCsv(file);
    expect(analysis.kind).toBe('executions');
    expect(analysis.mapping.account).toBe('Account');

    const options: ImportOptions = {
      accountId: 'default-account',
      accountIdsByName: { 'Funded Account': 'funded-account' },
      timezone: 'UTC',
      commissionMode: 'csv',
      defaultFees: 0,
      strategyId: null,
      session: '',
    };

    const preview = buildImportPreview([file], [analysis], options, INSTRUMENTS, new Set());
    expect(preview.trades).toHaveLength(2);
    expect(preview.trades[0]!.accountId).toBe('funded-account');
    expect(preview.trades[1]!.accountId).toBe('default-account');
  });
});
