import 'server-only';
import { eq } from 'drizzle-orm';
import { subscriptions } from '@htt/db/schema';
import { getSystemDb } from '@/lib/db';
import type { SessionUser } from '@/lib/auth/session';

export type PlanId = 'monthly' | 'annual';

export type EntitlementState =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'canceled_active'
  | 'expired'
  | 'none'
  | 'suspended';

export interface Entitlement {
  state: EntitlementState;
  plan: PlanId | null;
  /** Full read/write access to the journal. */
  active: boolean;
  /** Read-only access to existing records plus export. */
  readOnly: boolean;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  provider: string | null;
  summary: string;
}

const ACTIVE_STATES = new Set(['active', 'trialing']);

function planOf(value: string): PlanId | null {
  return value === 'monthly' || value === 'annual' ? value : null;
}

/**
 * Access rules, enforced server-side on every read and write:
 *  - active/trialing with an unexpired period → full access
 *  - cancel_at_period_end → full access until the paid period ends, then read-only
 *  - past_due → full access until the period ends, then read-only
 *  - expired / none → read-only; records and exports are never withheld
 *  - suspended by the owner → read-only, billing still visible
 */
export function evaluateEntitlement(
  user: Pick<SessionUser, 'suspended'>,
  row:
    | {
        plan: string;
        status: string;
        currentPeriodEnd: Date | null;
        cancelAtPeriodEnd: boolean;
        provider: string;
      }
    | null
): Entitlement {
  if (user.suspended) {
    return {
      state: 'suspended',
      plan: row ? planOf(row.plan) : null,
      active: false,
      readOnly: true,
      currentPeriodEnd: row?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: row?.cancelAtPeriodEnd ?? false,
      provider: row?.provider ?? null,
      summary: 'Account suspended by the administrator. Your records remain available to view and export.',
    };
  }

  if (!row) {
    return {
      state: 'none',
      plan: null,
      active: false,
      readOnly: true,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      provider: null,
      summary: 'No subscription yet. Subscribe to create new trades and upload screenshots.',
    };
  }

  const periodEnd = row.currentPeriodEnd ? new Date(row.currentPeriodEnd) : null;
  const periodValid = periodEnd ? periodEnd.getTime() > Date.now() : false;
  const active = ACTIVE_STATES.has(row.status) && (periodEnd ? periodValid : true);

  if (active) {
    return {
      state: row.status === 'trialing' ? 'trialing' : 'active',
      plan: planOf(row.plan),
      active: true,
      readOnly: false,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      provider: row.provider,
      summary: row.cancelAtPeriodEnd
        ? 'Your membership is canceled and stays active until the end of the paid period.'
        : row.provider === 'trial'
          ? 'Your 14-day free trial is active. Choose a plan before it ends to keep full access.'
          : 'Membership active.',
    };
  }

  if ((row.status === 'past_due' || row.status === 'canceled') && periodValid) {
    return {
      state: row.status === 'past_due' ? 'past_due' : 'canceled_active',
      plan: planOf(row.plan),
      active: true,
      readOnly: false,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      provider: row.provider,
      summary:
        row.status === 'past_due'
          ? 'Payment failed. Update your card to keep full access after this period.'
          : 'Canceled. Full access continues until the paid period ends.',
    };
  }

  return {
    state: 'expired',
    plan: planOf(row.plan),
    active: false,
    readOnly: true,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    provider: row.provider,
    summary:
      row.provider === 'trial'
        ? 'Your free trial has ended. Choose a plan to keep writing — your journal is read-only and exportable.'
        : 'Membership expired. Your journal is read-only and exportable until you resubscribe.',
  };
}

export async function getEntitlement(user: Pick<SessionUser, 'id' | 'suspended'>): Promise<Entitlement> {
  const db = getSystemDb();
  const rows = await db
    .select({
      plan: subscriptions.plan,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
      provider: subscriptions.provider,
    })
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.id))
    .limit(1);
  return evaluateEntitlement(user, rows[0] ?? null);
}

export class EntitlementError extends Error {
  constructor(message = 'An active membership is required for this action.') {
    super(message);
    this.name = 'EntitlementError';
  }
}

export async function requireWriteAccess(user: SessionUser): Promise<Entitlement> {
  const entitlement = await getEntitlement(user);
  if (!entitlement.active) throw new EntitlementError();
  return entitlement;
}
