import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Clock3 } from 'lucide-react';
import { Badge, ButtonLink, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { getSubscription } from '@/lib/billing/service';
import { PLANS } from '@/lib/billing/plans';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Checkout complete' };

/**
 * Stripe returns here after checkout. This page never activates access: the
 * signed webhook remains the only source of truth. It simply reports the
 * subscription state already stored by the server.
 */
export default async function BillingSuccessPage() {
  const user = await requireUser();
  const [entitlement, subscription] = await Promise.all([getEntitlement(user), getSubscription(user.id)]);
  const plan = entitlement.plan ? PLANS[entitlement.plan] : null;

  return (
    <div className="mx-auto max-w-[720px]">
      <PageHeader
        title="Checkout complete"
        description="Your payment provider is confirming the subscription. Access is granted only by the verified webhook."
      />

      <Panel
        title={entitlement.active ? 'Membership confirmed' : 'Waiting for confirmation'}
        description={
          entitlement.active
            ? 'The server has recorded an active entitlement.'
            : 'This normally takes a few seconds. Refresh this page if it does not update.'
        }
        actions={
          <Badge tone={entitlement.active ? 'gain' : 'warn'}>
            {entitlement.active ? 'Active' : entitlement.state}
          </Badge>
        }
      >
        <div className="flex items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded border border-[color:var(--color-line)] bg-[color:var(--color-canvas)]">
            {entitlement.active ? (
              <CheckCircle2 size={16} className="text-[color:var(--color-gain)]" />
            ) : (
              <Clock3 size={16} className="text-amber-300" />
            )}
          </span>
          <div>
            <p className="text-[12.5px] text-[color:var(--color-ink)]">
              {plan ? `${plan.name} — ${plan.priceLabel} / ${plan.interval}` : 'Subscription recorded'}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              {entitlement.summary}
            </p>
            {entitlement.currentPeriodEnd ? (
              <p className="mt-2 font-mono text-[11px] text-[color:var(--color-muted-dim)]">
                Current period ends {formatDate(entitlement.currentPeriodEnd, user.timezone)}
              </p>
            ) : null}
            {subscription?.lastInvoiceStatus ? (
              <p className="mt-1 font-mono text-[11px] text-[color:var(--color-muted-dim)]">
                Invoice: {subscription.lastInvoiceStatus}
              </p>
            ) : null}
          </div>
        </div>

        {!entitlement.active ? (
          <div className="mt-4">
            <Notice tone="info" title="Webhook pending">
              The checkout return page cannot activate a membership. If this message remains after a minute, open
              Billing and use the billing portal or contact support.
            </Notice>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-line-soft)] pt-4">
          <ButtonLink href="/billing" size="sm">
            Open billing
          </ButtonLink>
          <ButtonLink href="/dashboard" size="sm" variant="secondary">
            Go to Command Center
          </ButtonLink>
          <Link
            href="/contact"
            className="inline-flex h-8 items-center px-2 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            Contact support
          </Link>
        </div>
      </Panel>
    </div>
  );
}
