import { describe, expect, it } from 'vitest';
import {
  INSTRUMENTS,
  looksLikeLegacyDesktopExport,
  tradeDedupeKey,
  type ImportOptions,
} from '@htt/engine';
import { analyzeCsv, buildImportPreview } from '@htt/import';

/** The exact columns written by archive/desktop-v1 electron/repo.ts exportTradesCsv. */
const LEGACY_HEADERS = [
  'Date',
  'Account',
  'Instrument',
  'Direction',
  'Contracts',
  'Entry Time',
  'Entry Price',
  'Exit Time',
  'Exit Price',
  'Points',
  'Ticks',
  'Gross P&L',
  'Fees',
  'Net P&L',
  'Broker P&L',
  'Risk ($)',
  'R Multiple',
  'Strategy',
  'Session',
  'Grade',
  'Emotion',
  'Quality',
  'Mistakes',
  'Tags',
  'Lessons',
  'Notes',
  'Reviewed',
];

const ROW_FUNDED = [
  '2026-03-02',
  'Legacy Funded',
  'NQ',
  'long',
  '1',
  '2026-03-02T14:00:00.000Z',
  '18000',
  '2026-03-02T14:30:00.000Z',
  '18010',
  '10',
  '40',
  '200',
  '4.20',
  '195.80',
  '195.80',
  '200',
  '0.98',
  'Opening drive',
  'New York',
  'A',
  'calm',
  '5',
  'Early entry;Oversized',
  'A+;model',
  'Wait for retest',
  'Clean continuation',
  'yes',
];

const ROW_CASH = [
  '2026-03-03',
  'Legacy Cash',
  'ES',
  'short',
  '2',
  '2026-03-03T15:00:00.000Z',
  '5000',
  '2026-03-03T15:20:00.000Z',
  '4995',
  '5',
  '20',
  '500',
  '4.00',
  '496.00',
  '496.00',
  '250',
  '1.98',
  'Failed auction',
  'London',
  'B',
  'hesitant',
  '3',
  '',
  'model',
  '',
  'Partial fill ignored',
  'no',
];

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function legacyCsv(rows: string[][]): string {
  return [LEGACY_HEADERS, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

const OPTIONS: ImportOptions = {
  accountId: 'default-account',
  timezone: 'UTC',
  defaultFees: 0,
  strategyId: null,
  session: null,
  commissionMode: 'from-file',
};

describe('legacy desktop journal detection', () => {
  it('recognises the real export by its core columns', () => {
    expect(looksLikeLegacyDesktopExport(LEGACY_HEADERS)).toBe(true);
    expect(
      looksLikeLegacyDesktopExport([
        'Account',
        'Instrument',
        'Direction',
        'Contracts',
        'Entry Time',
        'Entry Price',
        'Exit Time',
        'Exit Price',
        'Net P&L',
      ])
    ).toBe(true);
    expect(
      looksLikeLegacyDesktopExport(['Account', 'Instrument', 'Direction', 'Entry Price', 'Exit Price', 'Net P&L'])
    ).toBe(false);
  });

  it('maps every journal column instead of guessing from broker aliases', () => {
    const analysis = analyzeCsv({ name: 'trades.csv', text: legacyCsv([ROW_FUNDED, ROW_CASH]) });
    expect(analysis.formatLabel).toBe('Legacy desktop journal export');
    expect(analysis.kind).toBe('trades');
    expect(analysis.mapping).toMatchObject({
      account: 'Account',
      symbol: 'Instrument',
      side: 'Direction',
      quantity: 'Contracts',
      entryTime: 'Entry Time',
      entryPrice: 'Entry Price',
      exitTime: 'Exit Time',
      exitPrice: 'Exit Price',
      fees: 'Fees',
      pnl: 'Net P&L',
      strategy: 'Strategy',
      session: 'Session',
      grade: 'Grade',
      emotion: 'Emotion',
      setupQuality: 'Quality',
      mistakes: 'Mistakes',
      tags: 'Tags',
      lessons: 'Lessons',
      notes: 'Notes',
      reviewed: 'Reviewed',
    });
    expect(analysis.sourceAccounts).toEqual(['Legacy Funded', 'Legacy Cash']);
  });

  it('routes each legacy account to its mapped destination without merging silently', () => {
    const analysis = analyzeCsv({ name: 'trades.csv', text: legacyCsv([ROW_FUNDED, ROW_CASH]) });
    const file = { name: 'trades.csv', text: legacyCsv([ROW_FUNDED, ROW_CASH]) };
    const preview = buildImportPreview([file], [analysis], {
      ...OPTIONS,
      accountIdsByName: { 'Legacy Funded': 'funded-account' },
    }, INSTRUMENTS, new Set());

    expect(preview.trades).toHaveLength(2);
    expect(preview.trades[0]!.accountId).toBe('funded-account');
    // Unmapped names fall back to the explicit destination; the UI shows the
    // mapping before commit rather than merging in the background.
    expect(preview.trades[1]!.accountId).toBe('default-account');
  });

  it('preserves journal fields and the broker net P&L', () => {
    const file = { name: 'trades.csv', text: legacyCsv([ROW_FUNDED, ROW_CASH]) };
    const analysis = analyzeCsv(file);
    const preview = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());
    const first = preview.trades[0]!;
    const second = preview.trades[1]!;

    expect(first).toMatchObject({
      brokerPnl: 195.8,
      fees: 4.2,
      entryTime: '2026-03-02T14:00:00.000Z',
      exitTime: '2026-03-02T14:30:00.000Z',
      session: 'New York',
      setupQuality: 5,
      grade: 'A',
      emotion: 'calm',
      lessons: 'Wait for retest',
      reviewed: true,
    });
    expect(first.tags).toEqual(['A+', 'model']);
    expect(first.mistakes).toEqual(['Early entry', 'Oversized']);
    expect(first.notes).toContain('Clean continuation');
    expect(first.notes).toContain('Imported strategy: Opening drive');

    expect(second).toMatchObject({ session: 'London', setupQuality: 3, grade: 'B', emotion: 'hesitant', reviewed: false });
    expect(second.mistakes).toEqual([]);
    expect(second.lessons).toBe('');
  });

  it('detects an existing trade as a duplicate and leaves it out of the import', () => {
    const file = { name: 'trades.csv', text: legacyCsv([ROW_FUNDED, ROW_CASH]) };
    const analysis = analyzeCsv(file);
    const firstPass = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());
    const existing = new Set([tradeDedupeKey(firstPass.trades[0]!)]);

    const secondPass = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, existing);
    expect(secondPass.duplicates).toHaveLength(1);
    expect(secondPass.duplicates[0]!.symbol).toBe('NQ');
    expect(secondPass.trades).toHaveLength(1);
    expect(secondPass.trades[0]!.symbol).toBe('ES');
  });

  it('reports an unknown instrument instead of inventing a specification', () => {
    const unknown = [...ROW_FUNDED];
    unknown[2] = 'ZZZZ9';
    const file = { name: 'trades.csv', text: legacyCsv([unknown]) };
    const analysis = analyzeCsv(file);
    const preview = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());

    expect(preview.trades).toHaveLength(0);
    expect(preview.skippedRows).toBe(1);
    expect(preview.issues.some((issue) => /unknown instrument/i.test(issue.message))).toBe(true);
  });
});
