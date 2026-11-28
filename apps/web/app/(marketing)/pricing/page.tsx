import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { Badge, Button, ButtonLink, Card, Notice, SectionHeading } from '@/components/ui';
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
    <div className="mx-auto max-w-6xl px-5 py-16">
      <SectionHeading
        eyebrow="Pricing"
        title="Two weeks free. Then two plans."
        description="Start with a 14-day free trial — no card required. When it ends, pick monthly or annual; both include the whole platform."
        align="center"
      />

      <div className="mx-auto mt-8 max-w-2xl">
        <Notice tone="success" title="14-day free trial — no card required">
          Create an account and use every feature for 14 days. We will email you before the trial ends; subscribe only if
          the journal is useful to you. If you do nothing, your data stays read-only and exportable.
        </Notice>
      </div>

      {params.error === 'billing' ? (
        <div className="mx-auto mt-8 max-w-xl">
          <Notice tone="warn" title="Checkout is not available yet">
            Card payments are not configured on this deployment. Everything else works, and you can create an
            account and start your 14-day free trial while billing credentials are being set up.
          </Notice>
        </div>
      ) : null}

      {params.checkout === 'canceled' ? (
        <div className="mx-auto mt-8 max-w-xl">
          <Notice tone="info" title="Checkout canceled">
            Nothing was charged. You can pick a plan whenever you are ready.
          </Notice>
        </div>
      ) : null}

      <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-2">
        {PLAN_LIST.map((plan) => {
          const highlight = plan.id === 'annual';
          return (
            <Card
              key={plan.id}
              className={`relative p-7 ${highlight ? 'border-[color:var(--color-blue-500)]/45 bg-[color:var(--color-blue-500)]/[0.05]' : ''}`}
            >
              {plan.badge ? (
                <div className="absolute right-6 top-6">
                  <Badge tone="info">{plan.badge}</Badge>
                </div>
              ) : null}
              <p className="text-[13px] font-medium text-white">{plan.name}</p>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight text-white">{plan.priceLabel}</span>
                <span className="text-[13px] text-[color:var(--color-muted)]">{plan.cadenceLabel}</span>
              </div>
              <p className="mt-1 text-[12px] text-[color:var(--color-muted-dim)]">
                {plan.interval === 'year' ? `${plan.effectiveMonthly} per month, billed annually` : 'Billed monthly'}
              </p>
              <p className="mt-3 min-h-[40px] text-[13px] leading-relaxed text-[color:var(--color-muted)]">
                {plan.summary}
              </p>

              <form action={checkoutAction} className="mt-6">
                <input type="hidden" name="plan" value={plan.id} />
                <Button type="submit" variant={highlight ? 'primary' : 'secondary'} className="w-full">
                  Choose {plan.name.toLowerCase()}
                  <ArrowRight size={15} />
                </Button>
              </form>

              <ul className="mt-6 space-y-2.5">
                {MEMBERSHIP_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[color:var(--color-muted)]">
                    <Check size={13} className="mt-0.5 shrink-0 text-[color:var(--color-gain)]" />
                    {feature}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <div className="mx-auto mt-6 max-w-4xl">
        <Notice tone="info" title="Test-mode billing">
          {mode === 'fixture'
            ? 'Stripe keys are not configured on this deployment, so checkout runs in test mode and grants a clearly-labelled test subscription. No card details are collected and no real payment is processed.'
            : 'Checkout uses Stripe. Only a server-verified payment confirmation activates a membership — the success page alone never grants access.'}
        </Notice>
      </div>

      <div className="mx-auto mt-14 max-w-4xl">
        <h2 className="text-center text-lg font-semibold text-white">Everything included in both plans</h2>
        <div className="surface mt-6 overflow-hidden p-0">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[color:var(--color-line)] bg-white/[0.02]">
              <tr>
                <th className="px-5 py-3 font-medium text-[color:var(--color-muted)]">Feature</th>
                <th className="px-5 py-3 text-center font-medium text-[color:var(--color-muted)]">Monthly</th>
                <th className="px-5 py-3 text-center font-medium text-[color:var(--color-muted)]">Annual</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.label} className="border-b border-white/[0.04] last:border-0">
                  <td className="px-5 py-3 text-[color:var(--color-muted)]">{row.label}</td>
                  <td className="px-5 py-3 text-center">
                    {row.monthly ? (
                      <Check size={15} className="mx-auto text-[color:var(--color-gain)]" />
                    ) : (
                      <Minus size={15} className="mx-auto text-[color:var(--color-muted-dim)]" />
                    )}
                  </td>
                  <td className="px-5 py-3 text-center">
                    {row.annual ? (
                      <Check size={15} className="mx-auto text-[color:var(--color-gain)]" />
                    ) : (
                      <Minus size={15} className="mx-auto text-[color:var(--color-muted-dim)]" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-3xl space-y-4 text-center">
        <p className="text-[13px] leading-relaxed text-[color:var(--color-muted)]">
          Cancel from the billing portal at any time. Access continues until the end of the period you have
          already paid for; after that the journal becomes read-only and stays exportable.
        </p>
        <p className="text-[12px] text-[color:var(--color-muted-dim)]">
          Prices are in US dollars. Applicable taxes may be added by the payment provider.{' '}
          <Link href="/legal/subscription-policy" className="text-[color:var(--color-blue-300)] hover:text-white">
            Read the subscription policy
          </Link>
          .
        </p>
        <div className="pt-2">
          <ButtonLink href="/register">
            Start your 14-day free trial
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
