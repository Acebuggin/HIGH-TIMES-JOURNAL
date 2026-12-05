import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL } from 'drizzle-orm';
import { tradeImages, trades } from '@htt/db/schema';
import {
  computeTradeMetrics,
  effectivePnl,
  roundMoney,
  tradeDedupeKey,
  type Trade,
  type TradeInput,
} from '@htt/engine';
import { db, withTenant } from '@/lib/db';
import { findInstrument, ensureInstruments } from '@/lib/services/instruments';
import { deleteImage } from '@/lib/storage';
import { csvCell } from '@/lib/csv';
import { assertAccountOwned } from '@/lib/services/accounts';
import type { LedgerResult, LedgerSort } from '@/lib/ledger-query';

export function toTrade(row: typeof trades.$inferSelect, imageCount?: number): Trade {
  return {
    id: row.id,
    accountId: row.accountId,
    symbol: row.symbol,
    assetClass: row.assetClass as Trade['assetClass'],
    direction: row.direction === 'short' ? 'short' : 'long',
    quantity: row.quantity,
    entryPrice: row.entryPrice,
    exitPrice: row.exitPrice,
    entryTime: row.entryTime.toISOString(),
    exitTime: row.exitTime.toISOString(),
    stopLoss: row.stopLoss,
    takeProfit: row.takeProfit,
    fees: row.fees,
    financing: row.financing,
    swap: row.swap,
    funding: row.funding,
    fxRate: row.fxRate,
    grossPnl: row.grossPnl,
    netPnl: row.netPnl,
    brokerPnl: row.brokerPnl,
    pnlOverride: row.pnlOverride,
    points: row.points,
    ticks: row.ticks,
    riskAmount: row.riskAmount,
    rMultiple: row.rMultiple,
    strategyId: row.strategyId,
    session: row.session,
    setupQuality: row.setupQuality,
    grade: row.grade,
    emotion: row.emotion,
    mistakes: row.mistakes ?? [],
    lessons: row.lessons,
    tags: row.tags ?? [],
    notes: row.notes,
    reviewed: row.reviewed,
    dedupeKey: row.dedupeKey,
    importBatchId: row.importBatchId,
    source: (row.source as Trade['source']) ?? 'manual',
    calculatorVersion: row.calculatorVersion,
    imageCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface TradeQuery {
  from?: Date | null;
  to?: Date | null;
  accountId?: string | null;
  symbol?: string | null;
  strategyId?: string | null;
  reviewed?: boolean | null;
  /** Free text across symbol, notes, lessons, session, grade, tags and mistakes. */
  search?: string | null;
  /** Effective net result, so an override is what the filter sees. */
  result?: LedgerResult | null;
  sort?: LedgerSort;
  /** Explicit selection (bulk export). */
  ids?: string[] | null;
  limit?: number;
  offset?: number;
}

/** Escape LIKE metacharacters so a search for "100%" stays a literal search. */
function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
}

function effectivePnlSql() {
  return sql`coalesce(${trades.pnlOverride}, ${trades.netPnl})`;
}

function buildWhere(userId: string, query: TradeQuery) {
  const clauses = [eq(trades.userId, userId)];
  if (query.from) clauses.push(gte(trades.exitTime, query.from));
  if (query.to) clauses.push(lte(trades.exitTime, query.to));
  if (query.accountId) clauses.push(eq(trades.accountId, query.accountId));
  if (query.symbol) clauses.push(eq(trades.symbol, query.symbol));
  if (query.strategyId) clauses.push(eq(trades.strategyId, query.strategyId));
  if (query.reviewed != null) clauses.push(eq(trades.reviewed, query.reviewed));
  if (query.ids?.length) clauses.push(inArray(trades.id, query.ids));

  if (query.search) {
    const term = likePattern(query.search);
    clauses.push(sql`(
      ${trades.symbol} ILIKE ${term} ESCAPE '\\'
      OR ${trades.notes} ILIKE ${term} ESCAPE '\\'
      OR ${trades.lessons} ILIKE ${term} ESCAPE '\\'
      OR coalesce(${trades.session}, '') ILIKE ${term} ESCAPE '\\'
      OR coalesce(${trades.grade}, '') ILIKE ${term} ESCAPE '\\'
      OR ${trades.tags}::text ILIKE ${term} ESCAPE '\\'
      OR ${trades.mistakes}::text ILIKE ${term} ESCAPE '\\'
    )`);
  }

  if (query.result === 'win') clauses.push(sql`${effectivePnlSql()} > 0.005`);
  if (query.result === 'loss') clauses.push(sql`${effectivePnlSql()} < -0.005`);
  if (query.result === 'breakeven') clauses.push(sql`${effectivePnlSql()} BETWEEN -0.005 AND 0.005`);

  return and(...clauses);
}

/** Only allow-listed sorts reach SQL; the mapping is deliberately total. */
function orderFor(sort: LedgerSort | undefined): SQL[] {
  switch (sort) {
    case 'exit_asc':
      return [asc(trades.exitTime), asc(trades.createdAt)];
    case 'pnl_desc':
      return [desc(effectivePnlSql()), desc(trades.exitTime)];
    case 'pnl_asc':
      return [asc(effectivePnlSql()), desc(trades.exitTime)];
    case 'r_desc':
      return [sql`${trades.rMultiple} DESC NULLS LAST`, desc(trades.exitTime)];
    case 'symbol_asc':
      return [asc(trades.symbol), desc(trades.exitTime)];
    default:
      return [desc(trades.exitTime), desc(trades.createdAt)];
  }
}

async function attachImageCounts(
  dbc: Parameters<Parameters<typeof withTenant>[1]>[0],
  userId: string,
  rows: (typeof trades.$inferSelect)[]
): Promise<Trade[]> {
  if (rows.length === 0) return [];
  const counts = await dbc
    .select({
      tradeId: tradeImages.tradeId,
      cnt: sql<number>`count(*)::int`,
    })
    .from(tradeImages)
    .where(eq(tradeImages.userId, userId))
    .groupBy(tradeImages.tradeId);
  const countMap = new Map(counts.map((c) => [c.tradeId, c.cnt]));
  return rows.map((row) => toTrade(row, countMap.get(row.id) ?? 0));
}

export async function listTrades(userId: string, query: TradeQuery = {}): Promise<Trade[]> {
  await db();
  const limit = Math.min(Math.max(query.limit ?? 5000, 1), 20000);
  return withTenant(userId, async (dbc) => {
    const rows = await dbc
      .select()
      .from(trades)
      .where(buildWhere(userId, query))
      .orderBy(...orderFor(query.sort))
      .limit(limit)
      .offset(query.offset ?? 0);
    return attachImageCounts(dbc, userId, rows);
  });
}

export async function pageTrades(
  userId: string,
  query: TradeQuery
): Promise<{ trades: Trade[]; total: number }> {
  await db();
  const where = buildWhere(userId, query);
  return withTenant(userId, async (dbc) => {
    const [rows, counted] = await Promise.all([
      dbc
        .select()
        .from(trades)
        .where(where)
        .orderBy(...orderFor(query.sort))
        .limit(Math.min(query.limit ?? 50, 500))
        .offset(query.offset ?? 0),
      dbc.select({ total: sql<number>`count(*)::int` }).from(trades).where(where),
    ]);
    return { trades: await attachImageCounts(dbc, userId, rows), total: counted[0]?.total ?? 0 };
  });
}

export async function getTrade(
  userId: string,
  id: string
): Promise<{ trade: Trade; images: (typeof tradeImages.$inferSelect)[] } | null> {
  await db();
  return withTenant(userId, async (dbc) => {
    const rows = await dbc
      .select()
      .from(trades)
      .where(and(eq(trades.userId, userId), eq(trades.id, id)))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const images = await dbc
      .select()
      .from(tradeImages)
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.tradeId, id)))
      .orderBy(asc(tradeImages.sortOrder), asc(tradeImages.createdAt));
    return { trade: toTrade(row), images };
  });
}

export interface SaveTradeOptions {
  source?: 'manual' | 'import' | 'demo' | 'api';
  importBatchId?: string | null;
  dedupeKey?: string | null;
}

type InstrumentRow = NonNullable<Awaited<ReturnType<typeof findInstrument>>>;

/** Columns shared by insert and update, so a new field cannot drift between them. */
function tradeColumns(
  input: TradeInput,
  symbol: string,
  instrument: InstrumentRow,
  metrics: ReturnType<typeof computeTradeMetrics>
) {
  return {
    accountId: input.accountId,
    strategyId: input.strategyId ?? null,
    symbol,
    assetClass: instrument.assetClass,
    direction: input.direction,
    quantity: input.quantity,
    entryPrice: input.entryPrice,
    exitPrice: input.exitPrice,
    entryTime: new Date(input.entryTime),
    exitTime: new Date(input.exitTime),
    stopLoss: input.stopLoss ?? null,
    takeProfit: input.takeProfit ?? null,
    fees: roundMoney(input.fees ?? 0),
    financing: roundMoney(input.financing ?? 0),
    swap: roundMoney(input.swap ?? 0),
    funding: roundMoney(input.funding ?? 0),
    fxRate: metrics.basis.fxRate,
    grossPnl: metrics.grossPnl,
    netPnl: metrics.netPnl,
    brokerPnl: input.brokerPnl ?? null,
    pnlOverride: input.pnlOverride ?? null,
    points: metrics.points,
    ticks: metrics.ticks,
    riskAmount: metrics.riskAmount,
    rMultiple: metrics.rMultiple,
    session: input.session ?? null,
    setupQuality: input.setupQuality ?? null,
    grade: input.grade ?? null,
    emotion: input.emotion ?? null,
    mistakes: input.mistakes ?? [],
    tags: input.tags ?? [],
    lessons: input.lessons ?? '',
    notes: input.notes ?? '',
    reviewed: input.reviewed ?? false,
    calculatorVersion: metrics.calculatorVersion,
  };
}

export async function createTrade(
  userId: string,
  input: TradeInput,
  options: SaveTradeOptions = {}
): Promise<Trade> {
  await db();
  await ensureInstruments(userId);
  await assertAccountOwned(userId, input.accountId);

  const symbol = input.symbol.trim().toUpperCase();
  const instrument = await findInstrument(userId, symbol);
  if (!instrument) {
    throw new Error(`Unknown instrument "${symbol}". Add its specification in Settings → Instruments.`);
  }
  if (!(input.quantity > 0)) throw new Error('Quantity must be greater than zero.');
  if (!Number.isFinite(input.entryPrice) || !Number.isFinite(input.exitPrice)) {
    throw new Error('Entry and exit prices are required.');
  }

  const entryTime = new Date(input.entryTime);
  const exitTime = new Date(input.exitTime);
  if (!Number.isFinite(entryTime.getTime()) || !Number.isFinite(exitTime.getTime())) {
    throw new Error('Entry and exit times are required.');
  }
  if (exitTime < entryTime) throw new Error('Exit time cannot be before entry time.');

  const metrics = computeTradeMetrics(
    { ...input, symbol, entryTime: entryTime.toISOString(), exitTime: exitTime.toISOString() },
    instrument
  );

  const baseKey = tradeDedupeKey({
    ...input,
    symbol,
    entryTime: entryTime.toISOString(),
    exitTime: exitTime.toISOString(),
  });
  const source = options.source ?? 'manual';
  const dedupeKey =
    options.dedupeKey ?? (source === 'import' ? baseKey : `${baseKey}~${randomUUID().slice(0, 8)}`);

  return withTenant(userId, async (dbc) => {
    const rows = await dbc
      .insert(trades)
      .values({
        userId,
        importBatchId: options.importBatchId ?? null,
        dedupeKey,
        source,
        ...tradeColumns(input, symbol, instrument, metrics),
      })
      .onConflictDoNothing()
      .returning();

    const row = rows[0];
    if (!row) {
      const existing = await dbc
        .select()
        .from(trades)
        .where(and(eq(trades.userId, userId), eq(trades.dedupeKey, dedupeKey)))
        .limit(1);
      if (existing[0]) return toTrade(existing[0]);
      throw new Error('Could not save the trade.');
    }
    return toTrade(row);
  });
}

export async function updateTrade(userId: string, id: string, input: TradeInput): Promise<Trade> {
  await db();
  await assertAccountOwned(userId, input.accountId);
  const symbol = input.symbol.trim().toUpperCase();
  const instrument = await findInstrument(userId, symbol);
  if (!instrument) throw new Error(`Unknown instrument "${symbol}".`);

  const entryTime = new Date(input.entryTime);
  const exitTime = new Date(input.exitTime);
  if (exitTime < entryTime) throw new Error('Exit time cannot be before entry time.');

  const metrics = computeTradeMetrics(
    { ...input, symbol, entryTime: entryTime.toISOString(), exitTime: exitTime.toISOString() },
    instrument
  );

  const rows = await withTenant(userId, (dbc) =>
    dbc
      .update(trades)
      .set({
        ...tradeColumns(input, symbol, instrument, metrics),
        updatedAt: new Date(),
      })
      .where(and(eq(trades.userId, userId), eq(trades.id, id)))
      .returning()
  );

  const row = rows[0];
  if (!row) throw new Error('Trade not found.');
  return toTrade(row);
}

export async function deleteTrade(userId: string, id: string): Promise<void> {
  await db();
  const images = await withTenant(userId, async (dbc) => {
    const found = await dbc
      .select({ storageKey: tradeImages.storageKey })
      .from(tradeImages)
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.tradeId, id)));
    await dbc.delete(trades).where(and(eq(trades.userId, userId), eq(trades.id, id)));
    return found;
  });
  await Promise.all(images.map((image) => deleteImage(image.storageKey)));
}

export async function duplicateTrade(userId: string, id: string): Promise<Trade> {
  const found = await getTrade(userId, id);
  if (!found) throw new Error('Trade not found.');
  const t = found.trade;
  return createTrade(userId, {
    accountId: t.accountId,
    symbol: t.symbol,
    direction: t.direction,
    quantity: t.quantity,
    entryPrice: t.entryPrice,
    exitPrice: t.exitPrice,
    entryTime: t.entryTime,
    exitTime: t.exitTime,
    stopLoss: t.stopLoss,
    takeProfit: t.takeProfit,
    fees: t.fees,
    financing: t.financing ?? 0,
    swap: t.swap ?? 0,
    funding: t.funding ?? 0,
    fxRate: t.fxRate,
    brokerPnl: t.brokerPnl,
    pnlOverride: t.pnlOverride,
    strategyId: t.strategyId,
    session: t.session,
    setupQuality: t.setupQuality,
    grade: t.grade,
    emotion: t.emotion,
    mistakes: t.mistakes,
    lessons: t.lessons,
    tags: t.tags,
    notes: t.notes,
    reviewed: false,
  });
}

export async function setReviewed(userId: string, ids: string[], reviewed: boolean): Promise<number> {
  if (ids.length === 0) return 0;
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .update(trades)
      .set({ reviewed, updatedAt: new Date() })
      .where(and(eq(trades.userId, userId), inArray(trades.id, ids)))
      .returning({ id: trades.id })
  );
  return rows.length;
}

export function tradesToCsv(rows: Trade[], timezone: string): string {
  const header = [
    'symbol',
    'asset_class',
    'direction',
    'quantity',
    'entry_price',
    'exit_price',
    'entry_time',
    'exit_time',
    'fees',
    'financing',
    'swap',
    'funding',
    'gross_pnl',
    'net_pnl',
    'broker_pnl',
    'points',
    'ticks',
    'risk_amount',
    'r_multiple',
    'session',
    'grade',
    'emotion',
    'strategy',
    'mistakes',
    'tags',
    'lessons',
    'notes',
    'reviewed',
    'source',
  ];
  const lines = rows.map((t) =>
    [
      t.symbol,
      t.assetClass,
      t.direction,
      t.quantity,
      t.entryPrice,
      t.exitPrice,
      new Date(t.entryTime).toISOString(),
      new Date(t.exitTime).toISOString(),
      t.fees,
      t.financing ?? 0,
      t.swap ?? 0,
      t.funding ?? 0,
      t.grossPnl,
      effectivePnl(t),
      t.brokerPnl ?? '',
      t.points,
      t.ticks,
      t.riskAmount ?? '',
      t.rMultiple ?? '',
      t.session ?? '',
      t.grade ?? '',
      t.emotion ?? '',
      t.strategyId ?? '',
      t.mistakes.join('; '),
      t.tags.join('; '),
      t.lessons,
      t.notes,
      t.reviewed ? 'yes' : 'no',
      t.source,
    ]
      .map(csvCell)
      .join(',')
  );
  return [`# timezone=${timezone}`, header.join(','), ...lines].join('\n');
}
