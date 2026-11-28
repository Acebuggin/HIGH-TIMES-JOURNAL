import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Minimal, dependency-free Stripe client using the REST API.
 * Only the endpoints this product needs are implemented, which keeps the
 * production surface small and auditable.
 */

const API = 'https://api.stripe.com/v1';

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

function secret(): string {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not configured.');
  return key;
}

async function post<T>(path: string, body: Record<string, string>): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret()}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Stripe-Version': '2024-06-20',
    },
    body: new URLSearchParams(body).toString(),
    cache: 'no-store',
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Stripe ${path} failed (${response.status}): ${text.slice(0, 400)}`);
  }
  return JSON.parse(text) as T;
}

export interface StripeCustomer {
  id: string;
  email: string | null;
}

export async function createCustomer(email: string, userId: string): Promise<StripeCustomer> {
  return post<StripeCustomer>('/customers', {
    email,
    'metadata[userId]': userId,
  });
}

export interface CheckoutSession {
  id: string;
  url: string;
}

export async function createCheckoutSession(input: {
  customerId: string;
  priceId: string;
  userId: string;
  plan: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<CheckoutSession> {
  return post<CheckoutSession>('/checkout/sessions', {
    mode: 'subscription',
    customer: input.customerId,
    'line_items[0][price]': input.priceId,
    'line_items[0][quantity]': '1',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    client_reference_id: input.userId,
    allow_promotion_codes: 'true',
    'subscription_data[metadata][userId]': input.userId,
    'subscription_data[metadata][plan]': input.plan,
  });
}

export async function createBillingPortalSession(customerId: string, returnUrl: string): Promise<{ url: string }> {
  return post<{ url: string }>('/billing_portal/sessions', {
    customer: customerId,
    return_url: returnUrl,
  });
}

export interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
}

/**
 * Verifies the Stripe-Signature header: t=<timestamp>,v1=<hex hmac>.
 * Rejects stale timestamps and compares digests in constant time.
 */
export function verifyStripeSignature(
  payload: string,
  header: string | null,
  options: { toleranceSeconds?: number; secret?: string } = {}
): { ok: boolean; reason?: string } {
  const endpointSecret = options.secret ?? process.env.STRIPE_WEBHOOK_SECRET;
  if (!endpointSecret) return { ok: false, reason: 'webhook_secret_missing' };
  if (!header) return { ok: false, reason: 'signature_missing' };

  const parts = header.split(',').reduce<Record<string, string[]>>((acc, chunk) => {
    const [key, value] = chunk.split('=');
    if (!key || !value) return acc;
    (acc[key] ??= []).push(value);
    return acc;
  }, {});

  const timestamp = Number(parts.t?.[0]);
  const signatures = parts.v1 ?? [];
  if (!Number.isFinite(timestamp) || signatures.length === 0) {
    return { ok: false, reason: 'signature_malformed' };
  }
  const tolerance = options.toleranceSeconds ?? 300;
  if (Math.abs(Date.now() / 1000 - timestamp) > tolerance) {
    return { ok: false, reason: 'timestamp_outside_tolerance' };
  }

  const expected = createHmac('sha256', endpointSecret).update(`${timestamp}.${payload}`).digest();
  for (const signature of signatures) {
    const candidate = Buffer.from(signature, 'hex');
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return { ok: true };
    }
  }
  return { ok: false, reason: 'signature_mismatch' };
}
