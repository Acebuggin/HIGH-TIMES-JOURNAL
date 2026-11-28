import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-trial-test-${randomUUID()}`);
process.env.NODE_ENV = 'test';
process.env.APP_ORIGIN = 'https://app.example.test';

let dbModule: typeof import('@htt/db');
let trial: typeof import('@/lib/billing/trial');
let entitlement: typeof import('@/lib/entitlement');
let email: typeof import('@/lib/email');

beforeAll(async () => {
  dbModule = await import('@htt/db');
  await dbModule.ensureSchema();
  trial = await import('@/lib/billing/trial');
  entitlement = await import('@/lib/entitlement');
  email = await import('@/lib/email');
}, 120_000);

async function createUser(label: string) {
  const emailAddress = `${label}-${randomUUID().slice(0, 8)}@example.test`;
  const rows = await dbModule
    .getDb()
    .insert(dbModule.schema.users)
    .values({ email: emailAddress, passwordHash: 'scrypt$16384$8$1$AA$AA' })
    .returning({ id: dbModule.schema.users.id });
  return { id: rows[0]!.id, email: emailAddress };
}

async function subscriptionFor(userId: string) {
  const rows = await dbModule
    .getDb()
    .select()
    .from(dbModule.schema.subscriptions)
    .where(eq(dbModule.schema.subscriptions.userId, userId))
    .limit(1);
  return rows[0]!;
}

describe('14-day cardless trial', () => {
  it('starts with full access for 14 days and no provider customer', async () => {
    const user = await createUser('trial-start');
    await trial.startTrial(user.id);

    const row = await subscriptionFor(user.id);
    expect(row.provider).toBe('trial');
    expect(row.status).toBe('trialing');
    expect(row.providerCustomerId).toBeNull();

    const days = (row.currentPeriodEnd!.getTime() - row.currentPeriodStart!.getTime()) / (24 * 60 * 60 * 1000);
    expect(days).toBeCloseTo(14, 5);

    const access = entitlement.evaluateEntitlement({ suspended: false }, row);
    expect(access.state).toBe('trialing');
    expect(access.active).toBe(true);
    expect(access.readOnly).toBe(false);
    expect(access.summary).toMatch(/14-day free trial/i);
  });

  it('becomes read-only with trial-specific copy when the period has passed', async () => {
    const user = await createUser('trial-expired');
    await trial.startTrial(user.id);
    const row = await subscriptionFor(user.id);

    const access = entitlement.evaluateEntitlement(
      { suspended: false },
      { ...row, currentPeriodEnd: new Date(Date.now() - 60_000) }
    );
    expect(access.state).toBe('expired');
    expect(access.active).toBe(false);
    expect(access.readOnly).toBe(true);
    expect(access.summary).toMatch(/free trial has ended/i);
  });

  it('sends one reminder in the final 24 hours and points at pricing', async () => {
    const user = await createUser('trial-reminder');
    await trial.startTrial(user.id);
    await dbModule
      .getDb()
      .update(dbModule.schema.subscriptions)
      .set({ currentPeriodEnd: new Date(Date.now() + 60 * 60 * 1000) })
      .where(eq(dbModule.schema.subscriptions.userId, user.id));

    const sent: email.EmailMessage[] = [];
    const result = await trial.sendTrialEndingReminders({
      send: async (message) => {
        sent.push(message);
        return { delivered: true, provider: 'resend' };
      },
    });

    expect(result).toEqual({ due: 1, sent: 1, failed: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(user.email);
    expect(sent[0]!.subject).toMatch(/free trial is about to end/i);
    expect(sent[0]!.text).toContain('https://app.example.test/pricing');

    const row = await subscriptionFor(user.id);
    expect(row.trialReminderSentAt).not.toBeNull();

    const second = await trial.sendTrialEndingReminders({
      send: async () => {
        throw new Error('must not send twice');
      },
    });
    expect(second).toEqual({ due: 0, sent: 0, failed: 0 });
  });

  it('does not email a trial that is not in its final day', async () => {
    const user = await createUser('trial-early');
    await trial.startTrial(user.id);

    const sent: string[] = [];
    const result = await trial.sendTrialEndingReminders({
      send: async (message) => {
        sent.push(message.to);
        return { delivered: true, provider: 'resend' };
      },
    });

    expect(result.due).toBe(0);
    expect(sent).toHaveLength(0);
    expect((await subscriptionFor(user.id)).trialReminderSentAt).toBeNull();
  });
});
