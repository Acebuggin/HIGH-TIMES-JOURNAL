import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { INSTRUMENTS, type ImportOptions } from '@htt/engine';
import { analyzeCsv, buildImportPreview } from '@htt/import';

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-legacy-migration-${randomUUID()}`);
process.env.NODE_ENV = 'test';

let accounts: typeof import('@/lib/services/accounts');
let instruments: typeof import('@/lib/services/instruments');
let trades: typeof import('@/lib/services/trades');
let imports: typeof import('@/lib/services/imports');
let dbModule: typeof import('@htt/db');

let customerA = '';
let customerB = '';
let accountA = '';
let accountB = '';
let manualTradeId = '';

const HEADERS = [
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

const ROW = [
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

const OPTIONS: ImportOptions = {
  accountId: '',
  timezone: 'UTC',
  defaultFees: 0,
  strategyId: null,
  session: null,
  commissionMode: 'from-file',
};

function legacyCsv(): string {
  return [HEADERS, ROW].map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell}"` : cell)).join(',')).join('\n');
}

beforeAll(async () => {
  dbModule = await import('@htt/db');
  accounts = await import('@/lib/services/accounts');
  instruments = await import('@/lib/services/instruments');
  trades = await import('@/lib/services/trades');
  imports = await import('@/lib/services/imports');

  await dbModule.ensureSchema();
  const db = dbModule.getDb();

  async function createUser(label: string) {
    const rows = await db
      .insert(dbModule.schema.users)
      .values({
        email: `${label}-${randomUUID().slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
        role: 'customer',
      })
      .returning({ id: dbModule.schema.users.id });
    return rows[0]!.id;
  }

  customerA = await createUser('legacy-a');
  customerB = await createUser('legacy-b');
  accountA = (await accounts.saveAccount(customerA, { name: 'Legacy Funded' })).id;
  accountB = (await accounts.saveAccount(customerB, { name: 'Other tenant' })).id;
  await instruments.listInstruments(customerA);

  const manual = await trades.createTrade(customerA, {
    accountId: accountA,
    symbol: 'ES',
    direction: 'long',
    quantity: 1,
    entryPrice: 5000,
    exitPrice: 5001,
    entryTime: '2026-01-10T14:00:00.000Z',
    exitTime: '2026-01-10T14:05:00.000Z',
  });
  manualTradeId = manual.id;
  OPTIONS.accountId = accountA;
});

describe('legacy migration commit and rollback', () => {
  it('commits the preview into the selected account with journal fields intact', async () => {
    const file = { name: 'trades.csv', text: legacyCsv() };
    const analysis = analyzeCsv(file);
    const preview = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());
    expect(preview.trades).toHaveLength(1);

    const result = await imports.commitImport(customerA, {
      accountId: accountA,
      filename: 'trades.csv',
      format: analysis.formatLabel,
      kind: analysis.kind,
      mapping: Object.fromEntries(
        Object.entries(analysis.mapping).filter(([, header]) => typeof header === 'string')
      ) as Record<string, string>,
      rowsRead: preview.rowsRead,
      skipped: preview.skippedRows,
      issues: preview.issues,
      trades: preview.trades,
    });

    expect(result.imported).toBe(1);
    expect(result.failed).toBe(0);
    const saved = (await trades.listTrades(customerA)).find((trade) => trade.importBatchId === result.batchId);
    expect(saved).toMatchObject({
      accountId: accountA,
      symbol: 'NQ',
      session: 'New York',
      setupQuality: 5,
      grade: 'A',
      emotion: 'calm',
      lessons: 'Wait for retest',
      reviewed: true,
      brokerPnl: 195.8,
    });
    expect(saved?.mistakes).toEqual(['Early entry', 'Oversized']);
    expect(saved?.tags).toEqual(['A+', 'model']);
    expect(saved?.notes).toContain('Clean continuation');
  });

  it('detects a re-import as duplicates and does not claim it as newly imported', async () => {
    const file = { name: 'trades.csv', text: legacyCsv() };
    const analysis = analyzeCsv(file);
    const existing = new Set((await trades.listTrades(customerA)).map((trade) => trade.dedupeKey));
    const preview = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, existing);
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.trades).toHaveLength(0);

    // Even if a client commits a stale preview, the service recognises that
    // the returned row belongs to an earlier batch and reports a duplicate.
    const stale = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());
    const result = await imports.commitImport(customerA, {
      accountId: accountA,
      filename: 'trades.csv',
      format: analysis.formatLabel,
      kind: analysis.kind,
      mapping: {},
      rowsRead: stale.rowsRead,
      skipped: stale.skippedRows,
      issues: stale.issues,
      trades: stale.trades,
    });
    expect(result.imported).toBe(0);
    expect(result.duplicates).toBe(1);
  });

  it('refuses to write a migration into another tenant’s account', async () => {
    const file = { name: 'trades.csv', text: legacyCsv() };
    const analysis = analyzeCsv(file);
    const preview = buildImportPreview([file], [analysis], OPTIONS, INSTRUMENTS, new Set());
    await expect(
      imports.commitImport(customerA, {
        accountId: accountA,
        filename: 'trades.csv',
        format: analysis.formatLabel,
        kind: analysis.kind,
        mapping: {},
        rowsRead: preview.rowsRead,
        skipped: preview.skippedRows,
        issues: preview.issues,
        trades: [{ ...preview.trades[0]!, accountId: accountB }],
      })
    ).rejects.toThrow(/not found/i);
  });

  it('rolls back only the migration batch and keeps manual trades', async () => {
    const batches = await imports.listImportBatches(customerA);
    const batch = batches.find((item) => item.tradeCount === 1 && item.status === 'committed');
    expect(batch).toBeDefined();

    await expect(imports.reverseImport(customerB, batch!.id)).rejects.toThrow(/not found/i);
    expect((await trades.listTrades(customerA)).some((trade) => trade.id === manualTradeId)).toBe(true);

    const removed = await imports.reverseImport(customerA, batch!.id);
    expect(removed).toBe(1);

    const remaining = await trades.listTrades(customerA);
    expect(remaining.some((trade) => trade.id === manualTradeId)).toBe(true);
    expect(remaining.some((trade) => trade.importBatchId === batch!.id)).toBe(false);

    const after = (await imports.listImportBatches(customerA)).find((item) => item.id === batch!.id);
    expect(after?.status).toBe('reversed');
    expect(after?.reversedAt).toBeTruthy();
  });
});
