export type PlanId = 'monthly' | 'annual';

export interface Plan {
  id: PlanId;
  name: string;
  priceCents: number;
  interval: 'month' | 'year';
  priceLabel: string;
  cadenceLabel: string;
  /** Equivalent monthly cost, used only for display. */
  effectiveMonthly: string;
  badge?: string;
  summary: string;
}

/**
 * Server-controlled pricing. The browser never sends an amount; checkout uses
 * these identifiers and the Stripe price configured for them.
 */
export const PLANS: Record<PlanId, Plan> = {
  monthly: {
    id: 'monthly',
    name: 'Monthly',
    priceCents: 500,
    interval: 'month',
    priceLabel: '$5',
    cadenceLabel: 'per month',
    effectiveMonthly: '$5.00',
    summary: 'Full access, billed monthly. Cancel any time.',
  },
  annual: {
    id: 'annual',
    name: 'Annual',
    priceCents: 3500,
    interval: 'year',
    priceLabel: '$35',
    cadenceLabel: 'per year',
    effectiveMonthly: '$2.92',
    badge: 'Best value',
    summary: 'Full access for a year — about 42% less than paying monthly.',
  },
};

export const PLAN_LIST: Plan[] = [PLANS.monthly, PLANS.annual];

export const MEMBERSHIP_FEATURES = [
  'Every asset class: futures, forex, CFDs, equities, options and crypto',
  'Unlimited trades, accounts, strategies and reviews',
  'Private screenshot storage with per-trade galleries',
  'CSV import with execution reconstruction and duplicate protection',
  'Full analytics lab, calendar, playbook and review room',
  'Cloud sync across desktop, tablet and phone',
  'Data export at any time, including after cancellation',
] as const;

export function planFromId(value: string | null | undefined): PlanId | null {
  return value === 'monthly' || value === 'annual' ? value : null;
}

export function priceIdFor(plan: PlanId): string | null {
  const key = plan === 'monthly' ? 'STRIPE_PRICE_MONTHLY' : 'STRIPE_PRICE_ANNUAL';
  const value = process.env[key];
  return value && value.startsWith('price_') ? value : null;
}
