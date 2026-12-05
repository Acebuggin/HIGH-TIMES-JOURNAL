import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { Badge, Button, ButtonLink, Notice } from '@/components/ui';
import { MEMBERSHIP_FEATURES, PLAN_LIST } from '@/lib/billing/plans';
import { billingMode } from '@/lib/billing/service';
import { checkoutAction } from './actions';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Start with a 14-day free trial, no card required. Then $5 per month or $35 per year for the complete platform and every supported market.',
};

const COMPARISON = [
  { label: 'All supported markets', monthly: true, annual: true },
  { label: 'Unlimited trades and accounts', monthly: true, annual: true },
  { label: 'Execution-level CSV import', monthly: true, annual: true },
  { label: 'Private screenshot storage', monthly: true, annual: true },
  { label: 'Performance lab and calendar', monthly: true, annual: true },
  { label: 'Strategy playbook and review room', monthly: true, annual: true },
  { label: 'Data export at any time', monthly: true, annual: true },
  { label: 'Priority support', monthly: true, annual: true },
];

export default function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; error?: string; checkout?: string }>;
}) {
  return <PricingContent searchParams={searchParams} />;
}

async function PricingContent({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; error?: string; checkout?: string }>;
}) {
  const params = await searchParams;
  const mode = billingMode();

  return (
    <div className="mx-auto max-w-[1040px] px-5 py-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[color:var(--color-line-soft)] pb-6">
        <div>
          <Badge tone="info">Pricing</Badge>
          <h1 className="mt-3 text-[30px] font-semibold tracking-tight text-[color:var(--color-ink)] sm:text-[36px]">
            Two weeks free. Two plans.
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-[color:var(--color-muted)]">
            Start with a 14-day free trial — no card required. Both plans include the whole platform and every
            supported market.
          </p>
        </div>
        <p className="text-[11px] text-[color:var(--color-muted-dim)]">Cancel any time · data stays exportable</p>
      </div>

      <div className="mt-4 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-2.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
        <span className="mr-2 inline-flex h-5 items-center rounded bg-[color:var(--color-gain)]/10 px-1.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-gain)]">
          Trial
        </span>
        14 days free, no card. We email before the trial ends; if you do nothing, the journal becomes read-only and
        stays exportable.
      </div>

      {params.error === 'billing' ? (
        <div className="mt-3">
          <Notice tone="warn" title="Checkout is not available yet">
            Card payments are not configured on this deployment. Everything else works, and you can create an
            account and start your 14-day free trial while billing credentials are being set up.
          </Notice>
        </div>
      ) : null}

      {params.checkout === 'canceled' ? (
        <div className="mt-3">
          <Notice tone="info" title="Checkout canceled">
            Nothing was charged. You can pick a plan whenever you are ready.
          </Notice>
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {PLAN_LIST.map((plan) => {
          const highlight = plan.id === 'annual';
          return (
            <div
              key={plan.id}
              className={`rounded-md border p-4 ${
                highlight
                  ? 'border-[color:var(--color-blue-500)]/60 bg-[color:var(--color-panel)]'
                  : 'border-[color:var(--color-line)] bg-[color:var(--color-panel)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-[color:var(--color-ink)]">{plan.name}</p>
                {plan.badge ? <Badge tone="info">{plan.badge}</Badge> : null}
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[30px] font-semibold tracking-tight text-[color:var(--color-ink)]">{plan.priceLabel}</span>
                <span className="text-[11px] text-[color:var(--color-muted)]">{plan.cadenceLabel}</span>
              </div>
              <p className="mt-1 text-[10.5px] text-[color:var(--color-muted-dim)]">
                {plan.interval === 'year' ? `${plan.effectiveMonthly} per month, billed annually` : 'Billed monthly'}
              </p>
              <p className="mt-2 min-h-[32px] text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">{plan.summary}</p>

              <form action={checkoutAction} className="mt-3">
                <input type="hidden" name="plan" value={plan.id} />
                <Button type="submit" variant={highlight ? 'primary' : 'secondary'} className="w-full">
                  Choose {plan.name.toLowerCase()} <ArrowRight size={14} />
                </Button>
              </form>

              <div className="mt-3 border-t border-[color:var(--color-line-soft)] pt-2.5">
                <p className="text-[10px] text-[color:var(--color-muted-dim)]">
                  Full access · no feature tiers · cancel any time
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-[color:var(--color-muted-dim)]">
        {mode === 'fixture'
          ? 'Test-mode billing: Stripe keys are not configured on this deployment, so checkout grants a clearly-labelled test subscription. No card details are collected and no real payment is processed.'
          : 'Checkout uses Stripe. Only a server-verified payment confirmation activates a membership — the success page alone never grants access.'}
      </p>

      <section className="mt-7">
        <div className="flex items-end justify-between gap-3 border-b border-[color:var(--color-line-soft)] pb-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[color:var(--color-ink)]">Everything included in both plans</h2>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted)]">
              {MEMBERSHIP_FEATURES.length} inclusions, no paid feature tiers.
            </p>
          </div>
          <Link href="/features" className="text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
            See all features
          </Link>
        </div>

        <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {MEMBERSHIP_FEATURES.map((feature) => (
            <div key={feature} className="flex items-start gap-2 border-b border-[color:var(--color-line-soft)] py-2">
              <Check size={12} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
              <span className="text-[11px] leading-relaxed text-[color:var(--color-muted)]">{feature}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-7 overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
        <table className="w-full text-left">
          <thead className="border-b border-[color:var(--color-line)] text-[10.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
            <tr>
              <th className="px-4 py-2.5 font-medium">Feature</th>
              <th className="px-4 py-2.5 text-center font-medium">Monthly</th>
              <th className="px-4 py-2.5 text-center font-medium">Annual</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map((row) => (
              <tr key={row.label} className="border-b border-[color:var(--color-line-soft)] last:border-0">
                <td className="px-4 py-2.5 text-[11.5px] text-[color:var(--color-muted)]">{row.label}</td>
                <td className="px-4 py-2.5 text-center">
                  {row.monthly ? (
                    <Check size={14} className="mx-auto text-[color:var(--color-gain)]" />
                  ) : (
                    <Minus size={14} className="mx-auto text-[color:var(--color-muted-dim)]" />
                  )}
                </td>
                <td className="px-4 py-2.5 text-center">
                  {row.annual ? (
                    <Check size={14} className="mx-auto text-[color:var(--color-gain)]" />
                  ) : (
                    <Minus size={14} className="mx-auto text-[color:var(--color-muted-dim)]" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-7 flex flex-col items-start justify-between gap-3 border-t border-[color:var(--color-line-soft)] pt-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
            Cancel from the billing portal at any time. Access continues through the paid period, then the journal
            becomes read-only and exportable.
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Prices are in US dollars. Applicable taxes may be added by the payment provider.{' '}
            <Link href="/legal/subscription-policy" className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
              Read the subscription policy
            </Link>
            .
          </p>
        </div>
        <ButtonLink href="/register">Start your 14-day free trial</ButtonLink>
      </div>
    </div>
  );
}
