import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-export-test-${randomUUID()}`);
process.env.UPLOAD_DIR = path.join(tmpdir(), `htt-export-uploads-${randomUUID()}`);
process.env.NODE_ENV = 'test';

let dbModule: typeof import('@htt/db');
let accounts: typeof import('@/lib/services/accounts');
let trades: typeof import('@/lib/services/trades');
let images: typeof import('@/lib/services/images');
let reviews: typeof import('@/lib/services/reviews');
let notes: typeof import('@/lib/services/notes');
let exportService: typeof import('@/lib/services/export');

let ownerId = '';
let otherId = '';
let ownerTradeId = '';

async function createUser(label: string) {
  const rows = await dbModule
    .getDb()
    .insert(dbModule.schema.users)
    .values({ email: `${label}-${randomUUID().slice(0, 8)}@example.test`, passwordHash: 'scrypt$16384$8$1$AA$AA' })
    .returning({ id: dbModule.schema.users.id });
  return rows[0]!.id;
}

beforeAll(async () => {
  dbModule = await import('@htt/db');
  accounts = await import('@/lib/services/accounts');
  trades = await import('@/lib/services/trades');
  images = await import('@/lib/services/images');
  reviews = await import('@/lib/services/reviews');
  notes = await import('@/lib/services/notes');
  exportService = await import('@/lib/services/export');

  await dbModule.ensureSchema();
  ownerId = await createUser('export-owner');
  otherId = await createUser('export-other');

  const ownerAccount = await accounts.saveAccount(ownerId, { name: 'Owner account' });
  const otherAccount = await accounts.saveAccount(otherId, { name: 'Other account' });

  const ownerTrade = await trades.createTrade(ownerId, {
    accountId: ownerAccount.id,
    symbol: 'NQ',
    direction: 'long',
    quantity: 1,
    entryPrice: 18000,
    exitPrice: 18020,
    entryTime: '2026-04-01T14:30:00.000Z',
    exitTime: '2026-04-01T15:00:00.000Z',
    notes: 'owner-only note',
  });
  ownerTradeId = ownerTrade.id;

  await trades.createTrade(otherId, {
    accountId: otherAccount.id,
    symbol: 'ES',
    direction: 'short',
    quantity: 1,
    entryPrice: 5000,
    exitPrice: 4990,
    entryTime: '2026-04-01T14:30:00.000Z',
    exitTime: '2026-04-01T15:00:00.000Z',
    notes: 'other-customer secret',
  });

  await reviews.saveReview(ownerId, {
    date: '2026-04-01',
    scope: 'daily',
    wentWell: 'followed the plan',
    planAdherence: 5,
  });
  await notes.saveNote(ownerId, { title: 'Plan', body: 'Only take A+ setups', tags: ['process'] });

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  );
  await images.addTradeImage(ownerId, png, { tradeId: ownerTradeId, caption: 'entry chart' });
});

describe('comprehensive data export', () => {
  it('includes every owned record and excludes credentials', async () => {
    const data = await exportService.buildDataExport(ownerId);

    expect(data.profile.email).toContain('export-owner');
    expect(data.tradingAccounts).toHaveLength(1);
    expect(data.trades).toHaveLength(1);
    expect(data.trades[0]!.notes).toBe('owner-only note');
    expect(data.reviews).toHaveLength(1);
    expect(data.notebookEntries).toHaveLength(1);
    expect(data.screenshots).toHaveLength(1);
    expect(data.screenshots[0]!.caption).toBe('entry chart');
    expect(data.subscription).toBeNull();

    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('mfaSecret');
    expect(serialized).not.toContain('other-customer secret');
  });

  it('never includes another tenant’s rows', async () => {
    const data = await exportService.buildDataExport(otherId);
    expect(data.trades).toHaveLength(1);
    expect(data.trades[0]!.symbol).toBe('ES');
    expect(JSON.stringify(data)).not.toContain('owner-only note');
    expect(data.screenshots).toHaveLength(0);
  });

  it('serializes dates safely to JSON', async () => {
    const data = await exportService.buildDataExport(ownerId);
    const decoded = JSON.parse(JSON.stringify(data)) as { generatedAt: string; trades: { exitTime: string }[] };
    expect(decoded.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(decoded.trades[0]!.exitTime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
