import 'server-only';
import { and, eq } from 'drizzle-orm';
import { instruments } from '@htt/db/schema';
import { INSTRUMENTS, type Instrument } from '@htt/engine';
import { db, withTenant } from '@/lib/db';

export function toInstrument(row: typeof instruments.$inferSelect): Instrument {
  return {
    symbol: row.symbol,
    name: row.name,
    assetClass: row.assetClass as Instrument['assetClass'],
    tickSize: row.tickSize,
    tickValue: row.tickValue,
    pointValue: row.pointValue,
    pipSize: row.pipSize ?? undefined,
    lotSize: row.lotSize ?? undefined,
    contractMultiplier: row.contractMultiplier ?? undefined,
    currency: row.currency,
    defaultFees: row.defaultFees,
    sector: row.sector,
    isCustom: row.isCustom,
    notes: row.notes,
  };
}

/** Seeds the catalogue the first time a customer opens the terminal. */
export async function ensureInstruments(userId: string): Promise<void> {
  await withTenant(userId, async (dbc) => {
    const existing = await dbc
      .select({ id: instruments.id })
      .from(instruments)
      .where(eq(instruments.userId, userId))
      .limit(1);
    if (existing.length > 0) return;
    await dbc
      .insert(instruments)
      .values(
        INSTRUMENTS.map((instrument) => ({
          userId,
          symbol: instrument.symbol,
          name: instrument.name,
          assetClass: instrument.assetClass,
          tickSize: instrument.tickSize,
          tickValue: instrument.tickValue,
          pointValue: instrument.pointValue,
          pipSize: instrument.pipSize ?? null,
          lotSize: instrument.lotSize ?? null,
          contractMultiplier: instrument.contractMultiplier ?? null,
          currency: instrument.currency,
          defaultFees: instrument.defaultFees,
          sector: instrument.sector,
          isCustom: false,
        }))
      )
      .onConflictDoNothing();
  });
}

export async function listInstruments(userId: string): Promise<Instrument[]> {
  await db();
  await ensureInstruments(userId);
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(instruments)
      .where(eq(instruments.userId, userId))
      .orderBy(instruments.symbol)
  );
  return rows.map(toInstrument);
}

export async function findInstrument(userId: string, symbol: string): Promise<Instrument | null> {
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(instruments)
      .where(and(eq(instruments.userId, userId), eq(instruments.symbol, symbol.toUpperCase())))
      .limit(1)
  );
  return rows[0] ? toInstrument(rows[0]) : null;
}

export interface InstrumentInput {
  symbol: string;
  name?: string;
  assetClass?: string;
  tickSize?: number;
  tickValue?: number;
  pointValue?: number;
  pipSize?: number | null;
  lotSize?: number | null;
  contractMultiplier?: number | null;
  currency?: string;
  defaultFees?: number;
  sector?: string;
  notes?: string;
}

export async function saveInstrument(userId: string, input: InstrumentInput): Promise<Instrument> {
  await db();
  const symbol = input.symbol.trim().toUpperCase();
  if (!/^[A-Z0-9._-]{1,20}$/.test(symbol)) throw new Error('Symbol must be 1–20 letters or digits.');
  const derivedPointValue =
    input.pointValue ??
    (input.tickSize && input.tickValue ? input.tickValue / input.tickSize : 1);

  const values = {
    userId,
    symbol,
    name: input.name ?? symbol,
    assetClass: input.assetClass ?? 'custom',
    tickSize: input.tickSize ?? 0.01,
    tickValue: input.tickValue ?? 0.01,
    pointValue: derivedPointValue,
    pipSize: input.pipSize ?? null,
    lotSize: input.lotSize ?? null,
    contractMultiplier: input.contractMultiplier ?? null,
    currency: input.currency ?? 'USD',
    defaultFees: input.defaultFees ?? 0,
    sector: input.sector ?? '',
    notes: input.notes ?? '',
    isCustom: true,
  };

  const rows = await withTenant(userId, (dbc) =>
    dbc
      .insert(instruments)
      .values(values)
      .onConflictDoUpdate({
        target: [instruments.userId, instruments.symbol],
        set: {
          name: values.name,
          assetClass: values.assetClass,
          tickSize: values.tickSize,
          tickValue: values.tickValue,
          pointValue: values.pointValue,
          pipSize: values.pipSize,
          lotSize: values.lotSize,
          contractMultiplier: values.contractMultiplier,
          currency: values.currency,
          defaultFees: values.defaultFees,
          sector: values.sector,
          notes: values.notes,
        },
      })
      .returning()
  );
  return toInstrument(rows[0]!);
}

export async function deleteInstrument(userId: string, symbol: string): Promise<void> {
  await db();
  await withTenant(userId, (dbc) =>
    dbc
      .delete(instruments)
      .where(and(eq(instruments.userId, userId), eq(instruments.symbol, symbol.toUpperCase())))
  );
}
