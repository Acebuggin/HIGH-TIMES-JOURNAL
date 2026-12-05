import type { Metadata } from 'next';
import Link from 'next/link';
import { CreditCard, ExternalLink } from 'lucide-react';
import { Badge, Button, ButtonLink, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { billingMode, fixtureBillingAllowed, getSubscription } from '@/lib/billing/service';
import { PLANS, MEMBERSHIP_FEATURES } from '@/lib/billing/plans';
import {
  cancelSubscriptionAction,
  expireFixtureSubscriptionAction,
  fixtureCheckoutAction,
  openPortalAction,
  resumeSubscriptionAction,
} from '@/app/(app)/actions';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Billing' };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    activated?: string;
    canceled?: string;
    resumed?: string;
    expired?: string;
    error?: string;
    readonly?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [entitlement, subscription] = await Promise.all([getEntitlement(user), getSubscription(user.id)]);
  const mode = billingMode();
  const canTestCheckout = fixtureBillingAllowed();
  const plan = entitlement.plan ? PLANS[entitlement.plan] : null;
  const isTrial = subscription?.provider === 'trial';
  const trialActive = isTrial && entitlement.active;

  const event = params.activated
    ? { tone: 'success' as const, title: 'Membership active', body: 'Test subscription activated. Full access is enabled.' }
    : params.canceled
      ? {
          tone: 'info' as const,
          title: 'Cancellation scheduled',
          body: 'You keep full access until the end of the paid period.',
        }
      : params.resumed
        ? { tone: 'success' as const, title: 'Renewal restored', body: 'Automatic renewal is active again.' }
        : params.expired
          ? {
              tone: 'warn' as const,
              title: 'Test membership expired',
              body: 'The paid period is now in the past. The journal is read-only until you choose a plan.',
            }
          : params.error === 'billing'
            ? {
                tone: 'warn' as const,
                title: 'Billing unavailable',
                body: 'Billing is not configured on this deployment yet.',
              }
            : params.readonly
              ? { tone: 'warn' as const, title: 'Membership required', body: 'That action needs an active membership.' }
              : null;

  const currentPeriodLabel = isTrial ? 'Trial ends' : 'Renews';

  return (
    <div className="mx-auto max-w-[1080px]">
      <PageHeader
        title="Billing"
        description="One membership, every feature, both plans. Cancel any time without losing your records."
        actions={
          subscription?.provider === 'stripe' ? (
            <form action={openPortalAction}>
              <Button type="submit" size="sm" variant="secondary">
                <ExternalLink size={13} /> Billing portal
              </Button>
            </form>
          ) : null
        }
      />

      <div className="surface mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded border border-[color:var(--color-line)] bg-[color:var(--color-canvas)]">
            <CreditCard size={15} className="text-[color:var(--color-blue-300)]" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12.5px] font-medium text-[color:var(--color-ink)]">
                {trialActive
                  ? '14-day free trial'
                  : plan
                    ? `${plan.priceLabel} / ${plan.interval}`
                    : isTrial
                      ? 'Free trial ended'
                      : 'No membership'}
              </p>
              <Badge tone={entitlement.active ? 'gain' : 'warn'}>{entitlement.state}</Badge>
              {subscription?.provider ? <Badge>{subscription.provider}</Badge> : null}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">{entitlement.summary}</p>
            {trialActive ? (
              <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                No card is on file. Your trial ends{' '}
                {entitlement.currentPeriodEnd ? formatDate(entitlement.currentPeriodEnd, user.timezone) : 'soon'}. Choose a
                plan to keep full access — nothing is charged until you do.
              </p>
            ) : null}
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
            {currentPeriodLabel}
          </p>
          <p className="mt-0.5 font-mono text-[12px] text-[color:var(--color-ink)]">
            {entitlement.currentPeriodEnd ? formatDate(entitlement.currentPeriodEnd, user.timezone) : '—'}
          </p>
        </div>
      </div>

      {event ? (
        <div className="mb-4">
          <Notice tone={event.tone} title={event.title}>
            {event.body}
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          <Panel
            title="Current plan"
            description="Server-verified entitlement state."
            actions={
              <Badge tone={entitlement.active ? 'gain' : 'warn'}>
                {entitlement.active ? 'Full access' : 'Read-only'}
              </Badge>
            }
          >
            <dl className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)] text-[12px]">
              {[
                ['Plan', trialActive ? '14-day free trial' : plan ? plan.name : isTrial ? 'Trial ended' : 'None'],
                ['Status', subscription?.status ?? 'none'],
                [currentPeriodLabel, entitlement.currentPeriodEnd ? formatDate(entitlement.currentPeriodEnd, user.timezone) : '—'],
                ['Cancel at period end', entitlement.cancelAtPeriodEnd ? 'Yes' : 'No'],
                ['Last invoice', subscription?.lastInvoiceStatus ?? '—'],
              ].map(([label, value]) => (
                <div key={label} className="grid gap-1 py-2.5 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                  <dt className="text-[11.5px] text-[color:var(--color-muted)]">{label}</dt>
                  <dd className="font-mono text-[12px] text-[color:var(--color-ink)] sm:text-right">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              {entitlement.active && !entitlement.cancelAtPeriodEnd && !isTrial ? (
                <form action={cancelSubscriptionAction}>
                  <Button type="submit" variant="danger" size="sm">
                    Cancel membership
                  </Button>
                </form>
              ) : null}
              {entitlement.cancelAtPeriodEnd ? (
                <form action={resumeSubscriptionAction}>
                  <Button type="submit" size="sm">
                    Resume membership
                  </Button>
                </form>
              ) : null}
              {!entitlement.active || trialActive ? (
                <ButtonLink href="/pricing" size="sm">
                  Choose a plan
                </ButtonLink>
              ) : null}
              {subscription?.provider === 'stripe' ? (
                <form action={openPortalAction}>
                  <Button type="submit" size="sm" variant="secondary">
                    Invoices and cards
                  </Button>
                </form>
              ) : null}
            </div>
          </Panel>

          {canTestCheckout ? (
            <Panel title="Test-mode billing" description="No card is collected and no payment is processed.">
              <Notice tone="warn" title="This deployment has no live payment provider">
                Activation writes a subscription marked <span className="font-mono">provider=fixture</span> so the
                full customer journey can be tested. It is disabled automatically in production.
              </Notice>
              {!entitlement.active || trialActive ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={fixtureCheckoutAction}>
                    <input type="hidden" name="plan" value="monthly" />
                    <Button type="submit" size="sm" variant="secondary">
                      Activate monthly (test)
                    </Button>
                  </form>
                  <form action={fixtureCheckoutAction}>
                    <input type="hidden" name="plan" value="annual" />
                    <Button type="submit" size="sm">
                      Activate annual (test)
                    </Button>
                  </form>
                </div>
              ) : null}
              {entitlement.active && subscription?.provider === 'fixture' ? (
                <form action={expireFixtureSubscriptionAction} className="mt-3">
                  <Button type="submit" size="sm" variant="secondary">
                    Simulate period end (test)
                  </Button>
                </form>
              ) : null}
            </Panel>
          ) : null}

          {mode === 'stripe' ? (
            <Panel title="Payment provider" description="Stripe subscriptions with server-verified webhooks.">
              <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                Access is granted only after a signed webhook confirms the subscription. The checkout success page
                itself never activates a membership. Card details are handled entirely by Stripe.
              </p>
            </Panel>
          ) : null}
        </div>

        <div className="space-y-4">
          <Panel title="Every plan includes" description="Identical in both plans.">
            <ul className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
              {MEMBERSHIP_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-2 py-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-gain)]" />
                  {feature}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="After cancellation" description="Nothing is deleted.">
            <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Access continues until the paid period ends. Then the journal becomes read-only: everything stays
              visible and exportable, but new trades and uploads are paused.
            </p>
            <Link
              href="/legal/subscription-policy"
              className="mt-3 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
            >
              Subscription policy →
            </Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
