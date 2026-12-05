import 'server-only';
import { and, eq } from 'drizzle-orm';
import { tradeImages, tradingAccounts, trades } from '@htt/db/schema';
import type { Account } from '@htt/engine';
import { db, withTenant } from '@/lib/db';
import { deleteImage } from '@/lib/storage';

export function toAccount(row: typeof tradingAccounts.$inferSelect): Account {
  return {
    id: row.id,
    name: row.name,
    firm: row.firm,
    externalAccountId: row.externalAccountId,
    type: row.type as Account['type'],
    startingBalance: row.startingBalance,
    profitTarget: row.profitTarget,
    maxLoss: row.maxLoss,
    dailyLossLimit: row.dailyLossLimit,
    consistencyPct: row.consistencyPct,
    status: row.status as Account['status'],
    currency: row.currency,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAccounts(userId: string): Promise<Account[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(tradingAccounts)
      .where(eq(tradingAccounts.userId, userId))
      .orderBy(tradingAccounts.createdAt)
  );
  return rows.map(toAccount);
}

export async function assertAccountOwned(userId: string, accountId: string): Promise<void> {
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select({ id: tradingAccounts.id })
      .from(tradingAccounts)
      .where(and(eq(tradingAccounts.userId, userId), eq(tradingAccounts.id, accountId)))
      .limit(1)
  );
  if (rows.length === 0) throw new Error('Trading account not found.');
}

export interface AccountInput {
  id?: string;
  name: string;
  firm?: string;
  externalAccountId?: string;
  type?: string;
  startingBalance?: number;
  profitTarget?: number | null;
  maxLoss?: number | null;
  dailyLossLimit?: number | null;
  consistencyPct?: number | null;
  status?: string;
  currency?: string;
  notes?: string;
}

export async function saveAccount(userId: string, input: AccountInput): Promise<Account> {
  await db();
  const name = input.name.trim().slice(0, 120);
  if (!name) throw new Error('Account name is required.');
  const values = {
    name,
    firm: input.firm ?? '',
    externalAccountId: input.externalAccountId ?? '',
    type: input.type ?? 'personal',
    startingBalance: input.startingBalance ?? 0,
    profitTarget: input.profitTarget ?? null,
    maxLoss: input.maxLoss ?? null,
    dailyLossLimit: input.dailyLossLimit ?? null,
    consistencyPct: input.consistencyPct ?? null,
    status: input.status ?? 'active',
    currency: input.currency ?? 'USD',
    notes: input.notes ?? '',
  };

  return withTenant(userId, async (dbc) => {
    if (input.id) {
      const rows = await dbc
        .update(tradingAccounts)
        .set({ ...values, updatedAt: new Date() })
        .where(and(eq(tradingAccounts.userId, userId), eq(tradingAccounts.id, input.id)))
        .returning();
      if (!rows[0]) throw new Error('Account not found.');
      return toAccount(rows[0]);
    }

    const rows = await dbc.insert(tradingAccounts).values({ userId, ...values }).returning();
    return toAccount(rows[0]!);
  });
}

export async function deleteAccount(userId: string, id: string): Promise<void> {
  await db();
  const images = await withTenant(userId, async (dbc) => {
    // The account delete cascades trade and image rows. Read the object keys
    // first so private files are removed after the database commits instead of
    // being left orphaned in storage.
    const found = await dbc
      .select({ storageKey: tradeImages.storageKey })
      .from(tradeImages)
      .innerJoin(trades, eq(tradeImages.tradeId, trades.id))
      .where(and(eq(tradeImages.userId, userId), eq(trades.userId, userId), eq(trades.accountId, id)));
    await dbc
      .delete(tradingAccounts)
      .where(and(eq(tradingAccounts.userId, userId), eq(tradingAccounts.id, id)));
    return found;
  });
  await Promise.all(images.map((image) => deleteImage(image.storageKey)));
}
