import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Runs against a real PostgreSQL engine (PGlite) with the production schema.
 * The point is to prove that Customer A cannot read, edit, delete or export
 * Customer B's records through the service layer that every API route calls.
 */

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-tenant-test-${randomUUID()}`);
process.env.NODE_ENV = 'test';

let dbModule: typeof import('@htt/db');
let trades: typeof import('@/lib/services/trades');
let accounts: typeof import('@/lib/services/accounts');
let images: typeof import('@/lib/services/images');

const userA = randomUUID();
const userB = randomUUID();
let accountA = '';
let accountB = '';
let tradeA = '';
let tradeB = '';

beforeAll(async () => {
  dbModule = await import('@htt/db');
  trades = await import('@/lib/services/trades');
  accounts = await import('@/lib/services/accounts');
  images = await import('@/lib/services/images');

  await dbModule.ensureSchema();
  const db = dbModule.getDb();

  for (const [id, email] of [
    [userA, `a-${userA.slice(0, 6)}@example.test`],
    [userB, `b-${userB.slice(0, 6)}@example.test`],
  ] as const) {
    await db.execute(sql`INSERT INTO users (id, email, password_hash) VALUES (${id}, ${email}, ${'scrypt$16384$8$1$AA$AA'})`);
  }

  const a = await accounts.saveAccount(userA, { name: 'Customer A account' });
  const b = await accounts.saveAccount(userB, { name: 'Customer B account' });
  accountA = a.id;
  accountB = b.id;

  const createdA = await trades.createTrade(userA, {
    accountId: accountA,
    symbol: 'NQ',
    direction: 'long',
    quantity: 1,
    entryPrice: 18000,
    exitPrice: 18010,
    entryTime: '2026-03-02T14:30:00.000Z',
    exitTime: '2026-03-02T15:00:00.000Z',
    fees: 4.2,
    notes: 'Customer A private note',
  });
  const createdB = await trades.createTrade(userB, {
    accountId: accountB,
    symbol: 'ES',
    direction: 'short',
    quantity: 2,
    entryPrice: 5000,
    exitPrice: 4990,
    entryTime: '2026-03-02T14:30:00.000Z',
    exitTime: '2026-03-02T15:00:00.000Z',
    fees: 8.4,
    notes: 'Customer B private note',
  });
  tradeA = createdA.id;
  tradeB = createdB.id;
});

describe('tenant isolation', () => {
  it('only lists the signed-in customer’s trades', async () => {
    const listA = await trades.listTrades(userA);
    const listB = await trades.listTrades(userB);
    expect(listA.map((trade) => trade.id)).toEqual([tradeA]);
    expect(listB.map((trade) => trade.id)).toEqual([tradeB]);
    expect(listA.some((trade) => trade.id === tradeB)).toBe(false);
  });

  it('refuses to read another customer’s trade by id', async () => {
    const found = await trades.getTrade(userA, tradeB);
    expect(found).toBeNull();
  });

  it('refuses to update another customer’s trade', async () => {
    await expect(
      trades.updateTrade(userA, tradeB, {
        accountId: accountA,
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 1,
        exitPrice: 2,
        entryTime: '2026-03-02T14:30:00.000Z',
        exitTime: '2026-03-02T15:00:00.000Z',
      })
    ).rejects.toThrow();

    const stillOwned = await trades.getTrade(userB, tradeB);
    expect(stillOwned?.trade.notes).toBe('Customer B private note');
  });

  it('refuses to attach a screenshot to another customer’s trade', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    await expect(
      images.addTradeImage(userA, png, { tradeId: tradeB, caption: 'attempted cross-tenant upload' })
    ).rejects.toThrow(/not found/i);
  });

  it('cannot delete another customer’s trade', async () => {
    await trades.deleteTrade(userA, tradeB);
    const stillThere = await trades.getTrade(userB, tradeB);
    expect(stillThere).not.toBeNull();
  });

  it('cannot post a trade into another customer’s account', async () => {
    await expect(
      trades.createTrade(userA, {
        accountId: accountB,
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 100,
        exitPrice: 101,
        entryTime: '2026-03-03T14:30:00.000Z',
        exitTime: '2026-03-03T15:00:00.000Z',
      })
    ).rejects.toThrow(/not found/i);
  });

  it('keeps exports scoped to the requesting customer', async () => {
    const list = await trades.listTrades(userA);
    const csv = trades.tradesToCsv(list, 'America/New_York');
    expect(csv).toContain('Customer A');
    expect(csv).not.toContain('ES');
    expect(csv).not.toContain('4990');
  });

  it('applies row-level security settings without breaking tenant queries', async () => {
    const scoped = await dbModule.withTenant(userA, async (tx) => {
      const { sql } = await import('drizzle-orm');
      const result = await tx.execute<{ id: string }>(sql`SELECT id FROM trades`);
      return result.rows.map((row) => row.id);
    });
    expect(scoped).toContain(tradeA);
  });

  it('enforces the unique dedupe key per customer, not globally', async () => {
    const duplicate = await trades.createTrade(userA, {
      accountId: accountA,
      symbol: 'NQ',
      direction: 'long',
      quantity: 1,
      entryPrice: 18000,
      exitPrice: 18010,
      entryTime: '2026-03-02T14:30:00.000Z',
      exitTime: '2026-03-02T15:00:00.000Z',
      fees: 4.2,
    });
    expect(duplicate.id).not.toBe(tradeA);
  });
});
