import { NextResponse } from 'next/server';
import { processStripeEvent, billingMode } from '@/lib/billing/service';
import { verifyStripeSignature, type StripeEvent } from '@/lib/billing/stripe';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Stripe webhook.
 *
 * The raw body is required for signature verification, so it is read as text
 * before any parsing. Unsigned, mistyped or stale requests are rejected, and
 * each event id is recorded so retries cannot double-apply a change.
 */
export async function POST(request: Request) {
  if (billingMode() !== 'stripe') {
    return NextResponse.json({ error: 'Billing is not configured.' }, { status: 503 });
  }

  const payload = await request.text();
  const signature = request.headers.get('stripe-signature');
  const verification = verifyStripeSignature(payload, signature);
  if (!verification.ok) {
    await audit({
      action: 'billing.webhook_rejected',
      actorRole: 'system',
      metadata: { reason: verification.reason ?? 'unknown' },
    });
    return NextResponse.json({ error: 'Invalid signature.', reason: verification.reason }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
  } catch {
    return NextResponse.json({ error: 'Malformed payload.' }, { status: 400 });
  }
  if (!event?.id || !event?.type) {
    return NextResponse.json({ error: 'Missing event fields.' }, { status: 400 });
  }

  try {
    const result = await processStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (error) {
    console.error('[billing] webhook processing failed', event.type, error);
    return NextResponse.json({ error: 'Processing failed.' }, { status: 500 });
  }
}
