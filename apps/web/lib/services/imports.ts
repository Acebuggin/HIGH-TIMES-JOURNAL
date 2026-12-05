import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { importBatches, importMappingTemplates, trades } from '@htt/db/schema';
import type { ImportPreview, ImportResult, TradeInput } from '@htt/engine';
import { roundMoney } from '@htt/engine';
import { db, withTenant } from '@/lib/db';
import { createTrade } from '@/lib/services/trades';
import { assertAccountOwned } from '@/lib/services/accounts';

export async function listImportBatches(userId: string) {
  await db();
  return withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(importBatches)
      .where(eq(importBatches.userId, userId))
      .orderBy(desc(importBatches.createdAt))
      .limit(50)
  );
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
  // A migration can route different source accounts to different destinations.
  // Validate every distinct destination before the batch row is created.
  for (const accountId of new Set(input.trades.map((trade) => trade.accountId))) {
    await assertAccountOwned(userId, accountId);
  }
  await assertAccountOwned(userId, input.accountId);

  const batchRows = await withTenant(userId, (dbc) =>
    dbc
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
      .returning({ id: importBatches.id })
  );
  const batchId = batchRows[0]!.id;

  let imported = 0;
  let duplicates = 0;
  let failed = 0;
  let netPnl = 0;
  let fees = 0;
  const issues = [...input.issues];

  for (const trade of input.trades) {
    try {
      const saved = await createTrade(userId, trade, {
        source: 'import',
        importBatchId: batchId,
      });
      // createTrade returns the existing row when the dedupe key is already
      // present. It belongs to the earlier batch, so this row is a duplicate,
      // not a new import.
      if (saved.importBatchId !== batchId) {
        duplicates += 1;
        continue;
      }
      imported += 1;
      netPnl = roundMoney(netPnl + (saved.pnlOverride ?? saved.netPnl));
      fees = roundMoney(fees + saved.fees);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      if (message.toLowerCase().includes('duplicate') || message.includes('dedupe')) {
        duplicates += 1;
      } else {
        failed += 1;
        issues.push({
          file: input.filename,
          row: 0,
          message: `${trade.symbol} ${trade.direction} ${trade.quantity}: ${message}`,
          severity: 'error',
        });
      }
    }
  }

  await withTenant(userId, (dbc) =>
    dbc
      .update(importBatches)
      .set({
        tradeCount: imported,
        status: imported > 0 ? 'committed' : 'empty',
      })
      .where(and(eq(importBatches.userId, userId), eq(importBatches.id, batchId)))
  );

  return {
    batchId,
    imported,
    duplicates,
    failed,
    skipped: input.skipped,
    issues: issues as ImportResult['issues'],
    totals: { netPnl, fees },
  };
}

/** Reverses a batch: removes only the trades created by that import. */
export async function reverseImport(userId: string, batchId: string): Promise<number> {
  await db();
  return withTenant(userId, async (dbc) => {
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
  });
}

export interface MappingTemplate {
  id: string;
  name: string;
  kind: string;
  mapping: Record<string, string>;
  updatedAt: string;
}

/** Saved header mappings are per-customer and never shared between accounts. */
export async function listMappingTemplates(userId: string): Promise<MappingTemplate[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(importMappingTemplates)
      .where(eq(importMappingTemplates.userId, userId))
      .orderBy(importMappingTemplates.name)
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    mapping: row.mapping ?? {},
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function saveMappingTemplate(
  userId: string,
  input: { name: string; kind: string; mapping: Record<string, string> }
): Promise<MappingTemplate> {
  await db();
  const name = input.name.trim().slice(0, 60);
  if (!name) throw new Error('A template name is required.');
  const kind = input.kind === 'executions' ? 'executions' : 'trades';
  const mapping = Object.fromEntries(
    Object.entries(input.mapping ?? {})
      .filter(([, header]) => typeof header === 'string' && header.trim())
      .map(([field, header]) => [field.slice(0, 40), header.trim().slice(0, 120)])
  );
  if (Object.keys(mapping).length === 0) throw new Error('The mapping is empty.');

  const rows = await withTenant(userId, (dbc) =>
    dbc
      .insert(importMappingTemplates)
      .values({ userId, name, kind, mapping })
      .onConflictDoUpdate({
        target: [importMappingTemplates.userId, importMappingTemplates.name],
        set: { kind, mapping, updatedAt: new Date() },
      })
      .returning()
  );
  const row = rows[0]!;
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    mapping: row.mapping ?? {},
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function deleteMappingTemplate(userId: string, templateId: string): Promise<boolean> {
  await db();
  const removed = await withTenant(userId, (dbc) =>
    dbc
      .delete(importMappingTemplates)
      .where(and(eq(importMappingTemplates.userId, userId), eq(importMappingTemplates.id, templateId)))
      .returning({ id: importMappingTemplates.id })
  );
  return removed.length > 0;
}

export function previewTotals(preview: ImportPreview) {
  return preview.totals;
}
