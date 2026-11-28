import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { importBatches, trades } from '@htt/db/schema';
import type { ImportPreview, ImportResult, TradeInput } from '@htt/engine';
import { roundMoney } from '@htt/engine';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';
import { createTrade } from '@/lib/services/trades';
import { assertAccountOwned } from '@/lib/services/accounts';

export async function listImportBatches(userId: string) {
  await db();
  return getDb()
    .select()
    .from(importBatches)
    .where(eq(importBatches.userId, userId))
    .orderBy(desc(importBatches.createdAt))
    .limit(50);
}

export async function commitImport(
  userId: string,
  input: {
    accountId: string;
    filename: string;
    format: string;
    kind: string;
    mapping: Record<string, string>;
    rowsRead: number;
    skipped: number;
    issues: unknown[];
    trades: TradeInput[];
  }
): Promise<ImportResult> {
  await db();
  await assertAccountOwned(userId, input.accountId);
  const dbc = getDb();

  const batchRows = await dbc
    .insert(importBatches)
    .values({
      userId,
      accountId: input.accountId,
      filename: input.filename.slice(0, 240),
      format: input.format,
      kind: input.kind,
      rowCount: input.rowsRead,
      skippedCount: input.skipped,
      status: 'committing',
      mapping: input.mapping,
      issues: input.issues,
      originalPreview: input.trades.slice(0, 25),
      committedAt: new Date(),
    })
    .returning({ id: importBatches.id });
  const batchId = batchRows[0]!.id;

  let imported = 0;
  let duplicates = 0;
  let netPnl = 0;
  let fees = 0;

  for (const trade of input.trades) {
    try {
      const saved = await createTrade(userId, trade, {
        source: 'import',
        importBatchId: batchId,
      });
      imported += 1;
      netPnl = roundMoney(netPnl + (saved.pnlOverride ?? saved.netPnl));
      fees = roundMoney(fees + saved.fees);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.toLowerCase().includes('duplicate') || message.includes('dedupe')) duplicates += 1;
      else duplicates += 1;
    }
  }

  await dbc
    .update(importBatches)
    .set({
      tradeCount: imported,
      status: imported > 0 ? 'committed' : 'empty',
    })
    .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId)));

  return {
    batchId,
    imported,
    duplicates,
    skipped: input.skipped,
    issues: input.issues as ImportResult['issues'],
    totals: { netPnl, fees },
  };
}

/** Reverses a batch: removes only the trades created by that import. */
export async function reverseImport(userId: string, batchId: string): Promise<number> {
  await db();
  const dbc = getDb();
  const owned = await dbc
    .select({ id: importBatches.id })
    .from(importBatches)
    .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId)))
    .limit(1);
  if (!owned[0]) throw new Error('Import batch not found.');

  const removed = await dbc
    .delete(trades)
    .where(and(eq(trades.userId, userId), eq(trades.importBatchId, batchId)))
    .returning({ id: trades.id });

  await dbc
    .update(importBatches)
    .set({ reversedAt: new Date(), status: 'reversed' })
    .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId)));

  return removed.length;
}

export function previewTotals(preview: ImportPreview) {
  return preview.totals;
}
