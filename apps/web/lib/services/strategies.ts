import 'server-only';
import { and, eq } from 'drizzle-orm';
import { strategies } from '@htt/db/schema';
import type { Strategy } from '@htt/engine';
import { db, withTenant } from '@/lib/db';

export function toStrategy(row: typeof strategies.$inferSelect): Strategy {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    entryRules: row.entryRules,
    exitRules: row.exitRules,
    riskManagement: row.riskManagement,
    confluences: row.confluences,
    sessions: row.sessions ?? [],
    instruments: row.instruments ?? [],
    checklist: row.checklist ?? [],
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listStrategies(userId: string): Promise<Strategy[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(strategies)
      .where(eq(strategies.userId, userId))
      .orderBy(strategies.name)
  );
  return rows.map(toStrategy);
}

export interface StrategyInput {
  id?: string;
  name: string;
  description?: string;
  entryRules?: string;
  exitRules?: string;
  riskManagement?: string;
  confluences?: string;
  sessions?: string[];
  instruments?: string[];
  checklist?: string[];
  notes?: string;
}

export async function saveStrategy(userId: string, input: StrategyInput): Promise<Strategy> {
  await db();
  const name = input.name.trim().slice(0, 120);
  if (!name) throw new Error('Strategy name is required.');
  const values = {
    name,
    description: input.description ?? '',
    entryRules: input.entryRules ?? '',
    exitRules: input.exitRules ?? '',
    riskManagement: input.riskManagement ?? '',
    confluences: input.confluences ?? '',
    sessions: input.sessions ?? [],
    instruments: input.instruments ?? [],
    checklist: input.checklist ?? [],
    notes: input.notes ?? '',
  };

  return withTenant(userId, async (dbc) => {
    if (input.id) {
      const rows = await dbc
        .update(strategies)
        .set({ ...values, updatedAt: new Date() })
        .where(and(eq(strategies.userId, userId), eq(strategies.id, input.id)))
        .returning();
      if (!rows[0]) throw new Error('Strategy not found.');
      return toStrategy(rows[0]);
    }

    const rows = await dbc
      .insert(strategies)
      .values({ userId, ...values })
      .returning();
    return toStrategy(rows[0]!);
  });
}

export async function deleteStrategy(userId: string, id: string): Promise<void> {
  await db();
  await withTenant(userId, (dbc) =>
    dbc
      .delete(strategies)
      .where(and(eq(strategies.userId, userId), eq(strategies.id, id)))
  );
}
