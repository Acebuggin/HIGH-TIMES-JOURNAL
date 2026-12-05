import 'server-only';
import { and, eq, isNull, lte } from 'drizzle-orm';
import { subscriptions, users } from '@htt/db/schema';
import { getSystemDb, systemDb } from '@/lib/db';
import { sendEmail, trialEndingEmail, type EmailMessage, type SendResult } from '@/lib/email';

export const TRIAL_DAYS = 14;
const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Every new account starts with full access for 14 days, no card required.
 * The subscription row is the single source of truth for entitlement, and
 * subscribing later upserts the same row through the normal billing flow.
 */
export async function startTrial(userId: string, now = new Date()): Promise<void> {
  await systemDb();
  await getSystemDb()
    .insert(subscriptions)
    .values({
      userId,
      plan: 'trial',
      status: 'trialing',
      provider: 'trial',
      currentPeriodStart: now,
      currentPeriodEnd: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
    })
    .onConflictDoNothing();
}

type TrialSender = (message: EmailMessage & { to: string }) => Promise<SendResult>;

/**
 * Sends one reminder in the final 24 hours of each trial. Safe to run hourly:
 * the timestamp is written only after delivery, so a provider failure retries
 * and a delivered reminder is never sent twice.
 */
export async function sendTrialEndingReminders(options: {
  now?: Date;
  send?: TrialSender;
} = {}): Promise<{ due: number; sent: number; failed: number }> {
  await systemDb();
  const now = options.now ?? new Date();
  const cutoff = new Date(now.getTime() + REMINDER_WINDOW_MS);
  const sender = options.send ?? ((message) => sendEmail(message));

  const due = await getSystemDb()
    .select({
      userId: subscriptions.userId,
      email: users.email,
      displayName: users.displayName,
      endsAt: subscriptions.currentPeriodEnd,
    })
    .from(subscriptions)
    .innerJoin(users, eq(users.id, subscriptions.userId))
    .where(
      and(
        eq(subscriptions.provider, 'trial'),
        eq(subscriptions.status, 'trialing'),
        isNull(subscriptions.trialReminderSentAt),
        lte(subscriptions.currentPeriodEnd, cutoff),
        isNull(users.deletedAt)
      )
    );

  let sent = 0;
  let failed = 0;
  for (const row of due) {
    if (!row.endsAt) continue;
    const result = await sender({
      ...trialEndingEmail(row.displayName, row.endsAt.getTime() <= now.getTime()),
      to: row.email,
    });
    // The local outbox counts as delivered outside production; a production
    // deployment without Resend must fail loudly and retry, not mark sent.
    const delivered = result.delivered || (result.provider === 'outbox' && process.env.NODE_ENV !== 'production');
    if (!delivered) {
      failed += 1;
      continue;
    }
    await getSystemDb()
      .update(subscriptions)
      .set({ trialReminderSentAt: now, updatedAt: new Date() })
      .where(and(eq(subscriptions.userId, row.userId), isNull(subscriptions.trialReminderSentAt)));
    sent += 1;
  }

  return { due: due.length, sent, failed };
}
