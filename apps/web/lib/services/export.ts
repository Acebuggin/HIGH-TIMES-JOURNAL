import 'server-only';
import { asc, desc, eq } from 'drizzle-orm';
import {
  importBatches,
  instruments,
  notebookEntries,
  reviews,
  strategies,
  subscriptions,
  supportMessages,
  tradeImages,
  trades,
  tradingAccounts,
  users,
} from '@htt/db/schema';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';

/**
 * Builds a portable archive of every record the customer owns.
 *
 * Deliberately excluded: password hashes, MFA secrets/recovery codes, session
 * tokens, provider secrets and signed attachment URLs (which expire). Screenshot
 * metadata is included; images remain downloadable from their trade.
 */
export async function buildDataExport(userId: string) {
  await db();
  const dbc = getDb();

  const [profileRows, subscriptionRows, accountRows, instrumentRows, strategyRows, tradeRows, reviewRows, noteRows, batchRows, imageRows, supportRows] =
    await Promise.all([
      dbc
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          timezone: users.timezone,
          currency: users.currency,
          sessionStart: users.sessionStart,
          sessionEnd: users.sessionEnd,
          emailVerifiedAt: users.emailVerifiedAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      dbc
        .select({
          plan: subscriptions.plan,
          status: subscriptions.status,
          currentPeriodStart: subscriptions.currentPeriodStart,
          currentPeriodEnd: subscriptions.currentPeriodEnd,
          cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
          trialEndsAt: subscriptions.trialEndsAt,
          createdAt: subscriptions.createdAt,
        })
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId))
        .limit(1),
      dbc.select().from(tradingAccounts).where(eq(tradingAccounts.userId, userId)).orderBy(asc(tradingAccounts.createdAt)),
      dbc.select().from(instruments).where(eq(instruments.userId, userId)).orderBy(asc(instruments.symbol)),
      dbc.select().from(strategies).where(eq(strategies.userId, userId)).orderBy(asc(strategies.createdAt)),
      dbc.select().from(trades).where(eq(trades.userId, userId)).orderBy(asc(trades.exitTime)),
      dbc.select().from(reviews).where(eq(reviews.userId, userId)).orderBy(asc(reviews.date)),
      dbc.select().from(notebookEntries).where(eq(notebookEntries.userId, userId)).orderBy(asc(notebookEntries.createdAt)),
      dbc.select().from(importBatches).where(eq(importBatches.userId, userId)).orderBy(asc(importBatches.createdAt)),
      dbc
        .select({
          id: tradeImages.id,
          tradeId: tradeImages.tradeId,
          caption: tradeImages.caption,
          category: tradeImages.category,
          sortOrder: tradeImages.sortOrder,
          byteSize: tradeImages.byteSize,
          contentType: tradeImages.contentType,
          width: tradeImages.width,
          height: tradeImages.height,
          createdAt: tradeImages.createdAt,
        })
        .from(tradeImages)
        .where(eq(tradeImages.userId, userId))
        .orderBy(asc(tradeImages.createdAt)),
      dbc
        .select()
        .from(supportMessages)
        .where(eq(supportMessages.userId, userId))
        .orderBy(desc(supportMessages.createdAt)),
    ]);

  const profile = profileRows[0];
  if (!profile) throw new Error('Account not found.');

  return {
    format: 'high-times-tradings-export',
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    profile,
    subscription: subscriptionRows[0] ?? null,
    tradingAccounts: accountRows,
    instruments: instrumentRows,
    strategies: strategyRows,
    trades: tradeRows,
    reviews: reviewRows,
    notebookEntries: noteRows,
    importBatches: batchRows,
    screenshots: imageRows,
    supportMessages: supportRows,
    notes: {
      screenshotsAreBinary: false,
      message: 'Screenshot files remain available from each trade while signed in; this archive includes their metadata.',
    },
  };
}

export type DataExport = Awaited<ReturnType<typeof buildDataExport>>;
