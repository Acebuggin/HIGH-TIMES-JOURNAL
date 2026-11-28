import { createHmac, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * Integration tests for the Stripe webhook route.
 *
 * No real Stripe keys and no network: the route, signature verification,
 * idempotency ledger, subscription writes and entitlement evaluation all run
 * against a real PostgreSQL engine (PGlite). Events are signed exactly as
 * Stripe signs them, so the only thing stubbed out is Stripe's delivery.
 */

const WEBHOOK_SECRET = 'whsec_test_htt_webhook_secret';

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-stripe-test-${randomUUID()}`);
process.env.NODE_ENV = 'test';
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
process.env.STRIPE_SECRET_KEY = 'sk_test_fake_for_webhook_tests';
process.env.STRIPE_PRICE_MONTHLY = 'price_test_monthly';
process.env.STRIPE_PRICE_ANNUAL = 'price_test_annual';
delete process.env.ALLOW_FIXTURE_BILLING;

let dbModule: typeof import('@htt/db');
let POST: typeof import('@/app/api/billing/webhook/route').POST;
let service: typeof import('@/lib/billing/service');
let entitlement: typeof import('@/lib/entitlement');

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const signature = createHmac('sha256', WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

async function send(event: unknown, options: { signature?: string } = {}) {
  const body = JSON.stringify(event);
  const response = await POST(
    new Request('http://127.0.0.1:3100/api/billing/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': options.signature ?? sign(body),
      },
      body,
    })
  );
  return { status: response.status, json: (await response.json()) as { received?: boolean; result?: string; error?: string } };
}

async function createUser(label: string): Promise<string> {
  const email = `${label}-${randomUUID().slice(0, 8)}@example.test`;
  const rows = await dbModule
    .getDb()
    .insert(dbModule.schema.users)
    .values({ email, passwordHash: 'scrypt$16384$8$1$AA$AA' })
    .returning({ id: dbModule.schema.users.id });
  return rows[0]!.id;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
const daysFromNow = (days: number) => nowSeconds() + days * 24 * 60 * 60;

interface CheckoutInput {
  userId: string;
  customer: string;
  subscription: string;
  plan?: 'monthly' | 'annual';
}

function checkoutEvent({ userId, customer, subscription, plan = 'monthly' }: CheckoutInput) {
  return {
    id: `evt_${randomUUID()}`,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: `cs_test_${randomUUID().slice(0, 8)}`,
        object: 'checkout.session',
        customer,
        subscription,
        client_reference_id: userId,
        metadata: { userId, plan },
        amount_total: plan === 'annual' ? 3500 : 500,
        payment_status: 'paid',
      },
    },
  };
}

function subscriptionEvent(input: {
  userId: string;
  customer: string;
  subscription: string;
  status?: string;
  periodEnd?: number;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: number | null;
  deleted?: boolean;
}) {
  const {
    userId,
    customer,
    subscription,
    status = 'active',
    periodEnd = daysFromNow(30),
    cancelAtPeriodEnd = false,
    canceledAt = null,
    deleted = false,
  } = input;
  return {
    id: `evt_${randomUUID()}`,
    type: deleted ? 'customer.subscription.deleted' : 'customer.subscription.updated',
    data: {
      object: {
        id: subscription,
        object: 'subscription',
        customer,
        status: deleted ? 'canceled' : status,
        current_period_start: nowSeconds(),
        current_period_end: periodEnd,
        cancel_at_period_end: cancelAtPeriodEnd,
        canceled_at: canceledAt,
        metadata: { userId, plan: 'monthly' },
      },
    },
  };
}

function invoiceEvent(type: 'invoice.paid' | 'invoice.payment_failed', input: { userId: string; customer: string }) {
  return {
    id: `evt_${randomUUID()}`,
    type,
    data: {
      object: {
        id: `in_test_${randomUUID().slice(0, 8)}`,
        object: 'invoice',
        customer: input.customer,
        metadata: { userId: input.userId },
        status: type === 'invoice.paid' ? 'paid' : 'open',
      },
    },
  };
}

function refundEvent(input: { userId: string; customer: string }) {
  return {
    id: `evt_${randomUUID()}`,
    type: 'charge.refunded',
    data: {
      object: {
        id: `ch_test_${randomUUID().slice(0, 8)}`,
        object: 'charge',
        customer: input.customer,
        metadata: { userId: input.userId },
        amount_refunded: 500,
        refunded: true,
      },
    },
  };
}

async function stateFor(userId: string) {
  const row = await service.getSubscription(userId);
  return { row, access: entitlement.evaluateEntitlement({ suspended: false }, row) };
}

beforeAll(async () => {
  dbModule = await import('@htt/db');
  await dbModule.ensureSchema();
  service = await import('@/lib/billing/service');
  entitlement = await import('@/lib/entitlement');
  ({ POST } = await import('@/app/api/billing/webhook/route'));
}, 120_000);

describe('Stripe webhook → subscription → entitlement', () => {
  it('activates full access after checkout.session.completed', async () => {
    const userId = await createUser('checkout');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;

    const response = await send(checkoutEvent({ userId, customer, subscription }));
    expect(response.status).toBe(200);
    expect(response.json.result).toBe('activated');

    const { row, access } = await stateFor(userId);
    expect(row?.provider).toBe('stripe');
    expect(row?.status).toBe('active');
    expect(row?.plan).toBe('monthly');
    expect(row?.providerSubscriptionId).toBe(subscription);
    expect(row?.lastInvoiceStatus).toBe('paid');
    expect(row!.currentPeriodEnd!.getTime()).toBeGreaterThan(Date.now());

    expect(access.state).toBe('active');
    expect(access.active).toBe(true);
    expect(access.readOnly).toBe(false);
    expect(access.plan).toBe('monthly');
    expect(access.provider).toBe('stripe');
  });

  it('extends the paid period on renewal and keeps access active', async () => {
    const userId = await createUser('renewal');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;
    await send(checkoutEvent({ userId, customer, subscription }));
    const before = await stateFor(userId);

    const renewedEnd = daysFromNow(395);
    const response = await send(subscriptionEvent({ userId, customer, subscription, periodEnd: renewedEnd }));
    expect(response.status).toBe(200);
    expect(response.json.result).toBe('subscription_active');

    const after = await stateFor(userId);
    expect(after.row!.currentPeriodEnd!.getTime()).toBe(renewedEnd * 1000);
    expect(after.row!.currentPeriodEnd!.getTime()).toBeGreaterThan(before.row!.currentPeriodEnd!.getTime());
    expect(after.row!.cancelAtPeriodEnd).toBe(false);
    expect(after.access.active).toBe(true);
    expect(after.access.state).toBe('active');
    expect(after.access.currentPeriodEnd!.getTime()).toBe(renewedEnd * 1000);
  });

  it('keeps access until period end after cancel_at_period_end, then makes it read-only', async () => {
    const userId = await createUser('cancel');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;
    await send(checkoutEvent({ userId, customer, subscription }));

    const periodEnd = daysFromNow(23);
    const scheduled = await send(
      subscriptionEvent({ userId, customer, subscription, periodEnd, cancelAtPeriodEnd: true })
    );
    expect(scheduled.json.result).toBe('subscription_active');

    const during = await stateFor(userId);
    expect(during.row!.cancelAtPeriodEnd).toBe(true);
    expect(during.access.active).toBe(true);
    expect(during.access.readOnly).toBe(false);
    expect(during.access.cancelAtPeriodEnd).toBe(true);
    expect(during.access.summary).toMatch(/stays active until the end/i);

    const canceled = await send(
      subscriptionEvent({
        userId,
        customer,
        subscription,
        deleted: true,
        periodEnd,
        canceledAt: nowSeconds(),
      })
    );
    expect(canceled.json.result).toBe('canceled');
    const afterDelete = await stateFor(userId);
    expect(afterDelete.row!.status).toBe('canceled');
    expect(afterDelete.access.active).toBe(true);
    expect(afterDelete.access.state).toBe('canceled_active');

    // Delivered after the paid period: the same row is now read-only.
    const expired = entitlement.evaluateEntitlement(
      { suspended: false },
      { ...afterDelete.row!, currentPeriodEnd: new Date(Date.now() - 60_000) }
    );
    expect(expired.state).toBe('expired');
    expect(expired.active).toBe(false);
    expect(expired.readOnly).toBe(true);
  });

  it('marks a failed payment past due but keeps access for the paid period', async () => {
    const userId = await createUser('failed');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;
    await send(checkoutEvent({ userId, customer, subscription }));

    const failed = await send(invoiceEvent('invoice.payment_failed', { userId, customer }));
    expect(failed.status).toBe(200);
    expect(failed.json.result).toBe('invoice_failed');

    const pastDue = await stateFor(userId);
    expect(pastDue.row!.status).toBe('past_due');
    expect(pastDue.row!.lastInvoiceStatus).toBe('failed');
    expect(pastDue.access.state).toBe('past_due');
    expect(pastDue.access.active).toBe(true);
    expect(pastDue.access.readOnly).toBe(false);
    expect(pastDue.access.summary).toMatch(/update your card/i);

    const paid = await send(invoiceEvent('invoice.paid', { userId, customer }));
    expect(paid.json.result).toBe('invoice_paid');
    const recovered = await stateFor(userId);
    expect(recovered.row!.status).toBe('active');
    expect(recovered.row!.lastInvoiceStatus).toBe('paid');
    expect(recovered.access.active).toBe(true);
  });

  it('records a refund without revoking the paid period', async () => {
    const userId = await createUser('refund');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;
    await send(checkoutEvent({ userId, customer, subscription }));

    const refund = await send(refundEvent({ userId, customer }));
    expect(refund.status).toBe(200);
    expect(refund.json.result).toBe('refunded');

    const { row, access } = await stateFor(userId);
    expect(row!.lastInvoiceStatus).toBe('refunded');
    expect(row!.status).toBe('active');
    expect(access.active).toBe(true);
    expect(access.readOnly).toBe(false);
  });

  it('ignores a duplicate delivery without moving the period or access', async () => {
    const userId = await createUser('duplicate');
    const customer = `cus_${randomUUID().slice(0, 8)}`;
    const subscription = `sub_${randomUUID().slice(0, 8)}`;
    const event = checkoutEvent({ userId, customer, subscription });

    const first = await send(event);
    expect(first.json.result).toBe('activated');
    const afterFirst = await stateFor(userId);

    await new Promise((resolve) => setTimeout(resolve, 25));

    const second = await send(event);
    expect(second.status).toBe(200);
    expect(second.json.result).toBe('duplicate_ignored');
    const afterSecond = await stateFor(userId);

    expect(afterSecond.row!.currentPeriodEnd!.getTime()).toBe(afterFirst.row!.currentPeriodEnd!.getTime());
    expect(afterSecond.access).toEqual(afterFirst.access);

    const events = await dbModule
      .getDb()
      .select({ id: dbModule.schema.billingEvents.id })
      .from(dbModule.schema.billingEvents)
      .where(
        and(
          eq(dbModule.schema.billingEvents.provider, 'stripe'),
          eq(dbModule.schema.billingEvents.eventId, event.id)
        )
      );
    expect(events).toHaveLength(1);
  });

  it('rejects a forged signature and writes nothing', async () => {
    const userId = await createUser('forged');
    const event = checkoutEvent({
      userId,
      customer: `cus_${randomUUID().slice(0, 8)}`,
      subscription: `sub_${randomUUID().slice(0, 8)}`,
    });
    const response = await send(event, { signature: `t=${nowSeconds()},v1=${'0'.repeat(64)}` });
    expect(response.status).toBe(400);
    expect(response.json.error).toBeDefined();

    const events = await dbModule
      .getDb()
      .select({ id: dbModule.schema.billingEvents.id })
      .from(dbModule.schema.billingEvents)
      .where(eq(dbModule.schema.billingEvents.eventId, event.id));
    expect(events).toHaveLength(0);

    const { row, access } = await stateFor(userId);
    expect(row).toBeNull();
    expect(access.state).toBe('none');
    expect(access.readOnly).toBe(true);
  });

  it('returns 503 when live billing is not configured', async () => {
    const key = process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    try {
      const response = await send({
        id: `evt_${randomUUID()}`,
        type: 'checkout.session.completed',
        data: { object: {} },
      });
      expect(response.status).toBe(503);
      expect(service.billingMode()).toBe('fixture');
    } finally {
      process.env.STRIPE_SECRET_KEY = key;
    }
  });

  it('acknowledges an event for an unknown customer without granting access', async () => {
    const event = subscriptionEvent({
      userId: randomUUID(),
      customer: `cus_unknown_${randomUUID().slice(0, 6)}`,
      subscription: `sub_unknown_${randomUUID().slice(0, 6)}`,
    });
    const response = await send(event);
    expect(response.status).toBe(200);
    expect(response.json.result).toBe('no_user');

    const stored = await dbModule
      .getDb()
      .select({ result: dbModule.schema.billingEvents.result })
      .from(dbModule.schema.billingEvents)
      .where(eq(dbModule.schema.billingEvents.eventId, event.id));
    expect(stored[0]?.result).toBe('no_user');
  });
});
