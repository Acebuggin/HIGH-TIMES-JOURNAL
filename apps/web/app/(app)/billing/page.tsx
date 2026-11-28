import type { Metadata } from 'next';
import Link from 'next/link';
import { CreditCard, ExternalLink } from 'lucide-react';
import { Badge, Button, ButtonLink, Card, Notice } from '@/components/ui';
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

  return (
    <div>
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

      {params.activated ? <div className="mb-4"><Notice tone="success" title="Membership active">Test subscription activated. Full access is enabled.</Notice></div> : null}
      {params.canceled ? <div className="mb-4"><Notice tone="info" title="Cancellation scheduled">You keep full access until the end of the paid period.</Notice></div> : null}
      {params.resumed ? <div className="mb-4"><Notice tone="success">Automatic renewal restored.</Notice></div> : null}
      {params.expired ? <div className="mb-4"><Notice tone="warn" title="Test membership expired">The paid period is now in the past. The journal is read-only until you choose a plan.</Notice></div> : null}
      {params.error === 'billing' ? <div className="mb-4"><Notice tone="warn">Billing is not configured on this deployment yet.</Notice></div> : null}
      {params.readonly ? <div className="mb-4"><Notice tone="warn">That action needs an active membership.</Notice></div> : null}
      {trialActive ? (
        <div className="mb-4">
          <Notice tone="info" title="14-day free trial">
            No card is on file. Your trial ends{' '}
            {entitlement.currentPeriodEnd ? formatDate(entitlement.currentPeriodEnd, user.timezone) : 'soon'}. Choose a
            plan to keep full access — nothing is charged until you do.
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">Current plan</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {trialActive ? '14-day free trial' : plan ? `${plan.priceLabel} / ${plan.interval}` : isTrial ? 'Free trial ended' : 'No membership'}
                </p>
                <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">{entitlement.summary}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <Badge tone={entitlement.active ? 'gain' : 'warn'}>{entitlement.state}</Badge>
                {subscription?.provider ? <Badge>{subscription.provider}</Badge> : null}
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
              {[
                ['Status', subscription?.status ?? 'none'],
                [isTrial ? 'Trial ends' : 'Renews', entitlement.currentPeriodEnd ? formatDate(entitlement.currentPeriodEnd, user.timezone) : '—'],
                ['Cancel at period end', entitlement.cancelAtPeriodEnd ? 'yes' : 'no'],
                ['Last invoice', subscription?.lastInvoiceStatus ?? '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-2.5 py-2">
                  <dt className="text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">{label}</dt>
                  <dd className="mt-0.5 font-mono text-white">{value}</dd>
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
          </Card>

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
          <Panel title="What your membership includes" description="Identical in both plans.">
            <ul className="space-y-1.5">
              {MEMBERSHIP_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-gain)]" />
                  {feature}
                </li>
              ))}
            </ul>
          </Panel>

          <Card className="p-5">
            <CreditCard size={16} className="text-[color:var(--color-blue-400)]" />
            <h2 className="mt-2 text-[13px] font-semibold text-white">After cancellation</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
              Access continues until the paid period ends. Then the journal becomes read-only: everything stays
              visible and exportable, but new trades and uploads are paused. Nothing is deleted.
            </p>
            <Link href="/legal/subscription-policy" className="mt-3 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
              Subscription policy →
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
