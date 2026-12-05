import 'server-only';
import { eq } from 'drizzle-orm';
import { billingEvents, subscriptions, users } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';
import { systemDb } from '@/lib/db';
import { audit } from '@/lib/audit';
import { PLANS, priceIdFor, type PlanId } from '@/lib/billing/plans';
import {
  createBillingPortalSession,
  createCheckoutSession,
  createCustomer,
  stripeConfigured,
  type StripeEvent,
} from '@/lib/billing/stripe';

export type BillingMode = 'stripe' | 'fixture';

export function billingMode(): BillingMode {
  if (!stripeConfigured()) return 'fixture';
  return priceIdFor('monthly') && priceIdFor('annual') ? 'stripe' : 'fixture';
}

/**
 * Test-mode billing is available only outside production. There is deliberately
 * no environment override: a production process can never mint a free paid
 * subscription through the fixture path.
 */
export function fixtureBillingAllowed(): boolean {
  return process.env.NODE_ENV !== 'production' && billingMode() === 'fixture';
}

export class BillingError extends Error {
  code: string;
  constructor(message: string, code = 'billing_error') {
    super(message);
    this.code = code;
    this.name = 'BillingError';
  }
}

export async function getSubscription(userId: string) {
  const rows = await getSystemDb()
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

async function upsertSubscription(values: {
  userId: string;
  plan: string;
  status: string;
  provider: string;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  currentPeriodStart?: Date | null;
  currentPeriodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: Date | null;
  lastInvoiceStatus?: string | null;
}): Promise<void> {
  await getSystemDb()
    .insert(subscriptions)
    .values({
      userId: values.userId,
      plan: values.plan,
      status: values.status,
      provider: values.provider,
      providerCustomerId: values.providerCustomerId ?? null,
      providerSubscriptionId: values.providerSubscriptionId ?? null,
      currentPeriodStart: values.currentPeriodStart ?? null,
      currentPeriodEnd: values.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: values.cancelAtPeriodEnd ?? false,
      canceledAt: values.canceledAt ?? null,
      lastInvoiceStatus: values.lastInvoiceStatus ?? null,
    })
    .onConflictDoUpdate({
      target: subscriptions.userId,
      set: {
        plan: values.plan,
        status: values.status,
        provider: values.provider,
        providerCustomerId: values.providerCustomerId ?? null,
        providerSubscriptionId: values.providerSubscriptionId ?? null,
        currentPeriodStart: values.currentPeriodStart ?? null,
        currentPeriodEnd: values.currentPeriodEnd ?? null,
        cancelAtPeriodEnd: values.cancelAtPeriodEnd ?? false,
        canceledAt: values.canceledAt ?? null,
        lastInvoiceStatus: values.lastInvoiceStatus ?? null,
        updatedAt: new Date(),
      },
    });
}

export interface CheckoutResult {
  url: string;
  mode: BillingMode;
}

export async function startCheckout(
  user: { id: string; email: string },
  plan: PlanId,
  origin: string
): Promise<CheckoutResult> {
  await systemDb();
  const existing = await getSubscription(user.id);

  if (billingMode() === 'fixture') {
    if (!fixtureBillingAllowed()) {
      throw new BillingError('Card payments are not configured on this deployment yet.', 'billing_unconfigured');
    }
    // Test-mode activation lives on the billing page; no payment data is
    // collected or stored.
    return { url: '/billing', mode: 'fixture' };
  }

  const priceId = priceIdFor(plan);
  if (!priceId) throw new BillingError('This plan is not available for card payment yet.', 'price_missing');

  let customerId = existing?.providerCustomerId ?? null;
  if (!customerId) {
    const customer = await createCustomer(user.email, user.id);
    customerId = customer.id;
    await getSystemDb()
      .insert(subscriptions)
      .values({
        userId: user.id,
        plan,
        status: 'incomplete',
        provider: 'stripe',
        providerCustomerId: customerId,
      })
      .onConflictDoUpdate({
        target: subscriptions.userId,
        set: { providerCustomerId: customerId, updatedAt: new Date() },
      });
  }

  const session = await createCheckoutSession({
    customerId,
    priceId,
    userId: user.id,
    plan,
    successUrl: `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/pricing?checkout=canceled`,
  });
  return { url: session.url, mode: 'stripe' };
}

export async function openBillingPortal(userId: string, origin: string): Promise<string> {
  const existing = await getSubscription(userId);
  if (billingMode() === 'fixture') {
    return '/billing';
  }
  if (!existing?.providerCustomerId) {
    throw new BillingError('No billing profile yet. Choose a plan to get started.', 'no_customer');
  }
  const session = await createBillingPortalSession(existing.providerCustomerId, `${origin}/billing`);
  return session.url;
}

/** Test-mode activation. Never callable in a live deployment. */
export async function activateFixtureSubscription(userId: string, plan: PlanId): Promise<void> {
  await systemDb();
  if (!fixtureBillingAllowed()) {
    throw new BillingError('Test billing is disabled on this deployment.', 'fixture_disabled');
  }
  const start = new Date();
  const end = new Date(start);
  if (plan === 'annual') end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);

  await upsertSubscription({
    userId,
    plan,
    status: 'active',
    provider: 'fixture',
    providerCustomerId: `cus_test_${userId.slice(0, 8)}`,
    providerSubscriptionId: `sub_test_${userId.slice(0, 8)}_${Date.now()}`,
    currentPeriodStart: start,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: false,
    lastInvoiceStatus: 'paid',
  });
  await audit({
    actorId: userId,
    actorRole: 'customer',
    action: 'billing.fixture_activated',
    targetType: 'subscription',
    targetId: userId,
    metadata: { plan, priceCents: PLANS[plan].priceCents },
  });
}

export async function cancelFixtureSubscription(userId: string): Promise<void> {
  if (!fixtureBillingAllowed()) throw new BillingError('Test billing is disabled.', 'fixture_disabled');
  await getSystemDb()
    .update(subscriptions)
    .set({ cancelAtPeriodEnd: true, canceledAt: new Date(), updatedAt: new Date() })
    .where(eq(subscriptions.userId, userId));
}

/** Test-mode only: moves the paid period into the past so read-only can be exercised. */
export async function expireFixtureSubscription(userId: string): Promise<void> {
  if (!fixtureBillingAllowed()) throw new BillingError('Test billing is disabled.', 'fixture_disabled');
  const existing = await getSubscription(userId);
  if (!existing || existing.provider !== 'fixture') {
    throw new BillingError('No test subscription to expire.', 'no_fixture_subscription');
  }
  await getSystemDb()
    .update(subscriptions)
    .set({ currentPeriodEnd: new Date(Date.now() - 60_000), updatedAt: new Date() })
    .where(eq(subscriptions.userId, userId));
  await audit({
    actorId: userId,
    actorRole: 'customer',
    action: 'billing.fixture_expired',
    targetType: 'subscription',
    targetId: userId,
    metadata: { plan: existing.plan },
  });
}

export async function resumeSubscription(userId: string): Promise<void> {
  await getSystemDb()
    .update(subscriptions)
    .set({ cancelAtPeriodEnd: false, canceledAt: null, updatedAt: new Date() })
    .where(eq(subscriptions.userId, userId));
}

function toDate(value: unknown): Date | null {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value * 1000);
  if (typeof value === 'string' && value) {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed : null;
  }
  return null;
}

function planFromObject(object: Record<string, unknown>): PlanId {
  const metadata = (object.metadata ?? {}) as Record<string, string>;
  if (metadata.plan === 'annual' || metadata.plan === 'monthly') return metadata.plan;
  const amount = Number(object.amount_total ?? object.amount ?? 0);
  return amount >= 3000 ? 'annual' : 'monthly';
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Metadata can outlive the account (or be malformed); only real users count. */
async function verifiedUserId(candidate: string): Promise<string | null> {
  if (!UUID_RE.test(candidate)) return null;
  const rows = await getSystemDb().select({ id: users.id }).from(users).where(eq(users.id, candidate)).limit(1);
  return rows[0]?.id ?? null;
}

async function userIdFor(object: Record<string, unknown>): Promise<string | null> {
  const metadata = (object.metadata ?? {}) as Record<string, string>;
  if (metadata.userId) return verifiedUserId(metadata.userId);
  if (typeof object.client_reference_id === 'string' && object.client_reference_id) {
    return verifiedUserId(object.client_reference_id);
  }
  const customerId = typeof object.customer === 'string' ? object.customer : null;
  if (customerId) {
    const rows = await getSystemDb()
      .select({ userId: subscriptions.userId })
      .from(subscriptions)
      .where(eq(subscriptions.providerCustomerId, customerId))
      .limit(1);
    if (rows[0]) return rows[0].userId;
  }
  const email = typeof object.customer_email === 'string' ? object.customer_email : null;
  if (email) {
    const rows = await getSystemDb().select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    if (rows[0]) return rows[0].id;
  }
  return null;
}

/**
 * Applies a verified Stripe event. Returns a short result string for the
 * webhook log. Duplicate event ids are ignored, making retries idempotent.
 */
export async function processStripeEvent(event: StripeEvent): Promise<string> {
  await systemDb();
  const dbc = getSystemDb();
  const inserted = await dbc
    .insert(billingEvents)
    .values({
      provider: 'stripe',
      eventId: event.id,
      eventType: event.type,
      payload: event as unknown as Record<string, unknown>,
    })
    .onConflictDoNothing()
    .returning({ id: billingEvents.id });

  if (inserted.length === 0) {
    // A previous attempt may have inserted the event and then failed before
    // applying it. Only a row with a processedAt timestamp is a true duplicate;
    // leaving a failed event unretryable would lose a payment transition.
    const existing = await dbc
      .select({ processedAt: billingEvents.processedAt })
      .from(billingEvents)
      .where(eq(billingEvents.eventId, event.id))
      .limit(1);
    if (!existing[0] || existing[0].processedAt) return 'duplicate_ignored';
  }

  const object = event.data?.object ?? {};
  const result = await applyStripeObject(event.type, object);
  await dbc
    .update(billingEvents)
    .set({ processedAt: new Date(), result })
    .where(eq(billingEvents.eventId, event.id));
  return result;
}

async function applyStripeObject(type: string, object: Record<string, unknown>): Promise<string> {
  const customerId = typeof object.customer === 'string' ? object.customer : null;

  if (type === 'checkout.session.completed') {
    const userId = await userIdFor(object);
    if (!userId) return 'no_user';
    const subscriptionId = typeof object.subscription === 'string' ? object.subscription : null;
    await upsertSubscription({
      userId,
      plan: planFromObject(object),
      status: 'active',
      provider: 'stripe',
      providerCustomerId: customerId,
      providerSubscriptionId: subscriptionId,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000),
      lastInvoiceStatus: 'paid',
    });
    return 'activated';
  }

  if (type.startsWith('customer.subscription.')) {
    const userId = await userIdFor(object);
    if (!userId) return 'no_user';
    const status = typeof object.status === 'string' ? object.status : 'incomplete';
    const periodEnd = toDate(object.current_period_end);
    const canceled = Boolean(object.canceled_at);
    await upsertSubscription({
      userId,
      plan: planFromObject(object),
      status,
      provider: 'stripe',
      providerCustomerId: customerId,
      providerSubscriptionId: typeof object.id === 'string' ? object.id : null,
      currentPeriodStart: toDate(object.current_period_start),
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: Boolean(object.cancel_at_period_end),
      canceledAt: canceled ? toDate(object.canceled_at) : null,
    });
    if (type === 'customer.subscription.deleted') return 'canceled';
    return `subscription_${status}`;
  }

  if (type === 'invoice.paid' || type === 'invoice.payment_failed') {
    const userId = await userIdFor(object);
    if (!userId) return 'no_user';
    const paid = type === 'invoice.paid';
    await getSystemDb()
      .update(subscriptions)
      .set({
        status: paid ? 'active' : 'past_due',
        lastInvoiceStatus: paid ? 'paid' : 'failed',
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.userId, userId));
    return paid ? 'invoice_paid' : 'invoice_failed';
  }

  if (type === 'charge.refunded') {
    const userId = await userIdFor(object);
    if (!userId) return 'no_user';
    await getSystemDb()
      .update(subscriptions)
      .set({ lastInvoiceStatus: 'refunded', updatedAt: new Date() })
      .where(eq(subscriptions.userId, userId));
    return 'refunded';
  }

  return 'ignored';
}
