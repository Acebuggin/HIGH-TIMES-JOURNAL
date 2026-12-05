import 'server-only';
import { and, eq } from 'drizzle-orm';
import { reviews } from '@htt/db/schema';
import type { DailyReview, ReviewInput } from '@htt/engine';
import { db, withTenant } from '@/lib/db';

export function toReview(row: typeof reviews.$inferSelect): DailyReview {
  return {
    id: row.id,
    date: row.date,
    scope: row.scope as DailyReview['scope'],
    accountId: row.accountId,
    wentWell: row.wentWell,
    wentWrong: row.wentWrong,
    planAdherence: row.planAdherence,
    emotionalState: row.emotionalState,
    bestSetup: row.bestSetup,
    biggestMistake: row.biggestMistake,
    lessons: row.lessons,
    nextSession: row.nextSession,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listReviews(userId: string, scope?: string): Promise<DailyReview[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(reviews)
      .where(scope ? and(eq(reviews.userId, userId), eq(reviews.scope, scope)) : eq(reviews.userId, userId))
      .orderBy(reviews.date)
  );
  return rows.map(toReview);
}

export async function saveReview(userId: string, input: ReviewInput): Promise<DailyReview> {
  await db();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error('Review date must be YYYY-MM-DD.');
  const scope = input.scope === 'weekly' || input.scope === 'monthly' ? input.scope : 'daily';
  const values = {
    userId,
    accountId: input.accountId ?? null,
    date: input.date,
    scope,
    wentWell: input.wentWell ?? '',
    wentWrong: input.wentWrong ?? '',
    planAdherence: input.planAdherence ?? null,
    emotionalState: input.emotionalState ?? '',
    bestSetup: input.bestSetup ?? '',
    biggestMistake: input.biggestMistake ?? '',
    lessons: input.lessons ?? '',
    nextSession: input.nextSession ?? '',
    notes: input.notes ?? '',
  };

  const rows = await withTenant(userId, (dbc) =>
    dbc
      .insert(reviews)
      .values(values)
      .onConflictDoUpdate({
        target: [reviews.userId, reviews.scope, reviews.date],
        set: {
          accountId: values.accountId,
          wentWell: values.wentWell,
          wentWrong: values.wentWrong,
          planAdherence: values.planAdherence,
          emotionalState: values.emotionalState,
          bestSetup: values.bestSetup,
          biggestMistake: values.biggestMistake,
          lessons: values.lessons,
          nextSession: values.nextSession,
          notes: values.notes,
          updatedAt: new Date(),
        },
      })
      .returning()
  );
  return toReview(rows[0]!);
}

export async function deleteReview(userId: string, id: string): Promise<void> {
  await db();
  await withTenant(userId, (dbc) =>
    dbc
      .delete(reviews)
      .where(and(eq(reviews.userId, userId), eq(reviews.id, id)))
  );
}
