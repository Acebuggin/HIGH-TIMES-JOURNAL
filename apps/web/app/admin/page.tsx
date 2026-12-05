import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { adminOverview } from '@/lib/services/admin';
import { requireAdmin } from '@/lib/auth/session';
import { money, num, bytes, pct } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin overview' };

export default async function AdminOverviewPage() {
  await requireAdmin();
  const overview = await adminOverview();

  const conversion = overview.totalUsers > 0 ? overview.activeSubscribers / overview.totalUsers : null;

  return (
    <div>
      <PageHeader
        title="Business overview"
        description="Revenue, subscriptions and platform usage from recorded account data."
        actions={
          <Badge tone={overview.maintenanceMode ? 'warn' : 'gain'}>
            {overview.maintenanceMode ? 'Maintenance mode' : 'Live'}
          </Badge>
        }
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-line)] md:grid-cols-4">
        {[
          {
            label: 'MRR',
            value: money(overview.mrrCents / 100),
            note: `${overview.monthlyCount} monthly · ${overview.annualCount} annual`,
          },
          { label: 'ARR (run rate)', value: money(overview.arrCents / 100), note: 'MRR × 12' },
          {
            label: 'Active subscribers',
            value: String(overview.activeSubscribers),
            note: `${overview.trialing} trialing · ${overview.pastDue} past due`,
          },
          {
            label: 'Registered customers',
            value: String(overview.totalUsers),
            note: `${overview.newLast30Days} in last 30 days`,
          },
          { label: 'New (30d)', value: String(overview.newLast30Days), note: 'registrations' },
          { label: 'Cancellations', value: String(overview.canceled), note: 'total canceled' },
          { label: 'Failed payments', value: String(overview.failedPayments), note: 'latest invoice failed' },
          { label: 'Refunds', value: String(overview.refunded), note: 'recorded refunds' },
        ].map((metric) => (
          <div key={metric.label} className="bg-[color:var(--color-panel)] p-3.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
              {metric.label}
            </p>
            <p className="mt-1 font-mono text-[21px] font-semibold tracking-tight text-[color:var(--color-ink)] tnum">{metric.value}</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">{metric.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Revenue mix" description="Recorded subscriptions only.">
          <dl className="divide-y divide-[color:var(--color-line-soft)] text-[12px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Monthly plan</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{overview.monthlyCount} × $5</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Annual plan</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{overview.annualCount} × $35</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Normalised MRR</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{money(overview.mrrCents / 100)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Paid conversion</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{pct(conversion)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
            No revenue is reported without a recorded subscription row.
          </p>
        </Panel>

        <Panel title="Platform usage" description="Aggregate counts, never trade content.">
          <dl className="divide-y divide-[color:var(--color-line-soft)] text-[12px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Trades stored</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{num(overview.tradeCount, 0)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Screenshots</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{num(overview.screenshotCount, 0)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Attachment storage</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{bytes(overview.storageBytes)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Verified emails</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">
                {overview.verifiedUsers}/{overview.totalUsers}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Needs attention" description="Operational queue.">
          <dl className="divide-y divide-[color:var(--color-line-soft)] text-[12px]">
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Open support messages</dt>
              <dd>
                <Link
                  href="/admin/support"
                  className="font-mono text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]"
                >
                  {overview.openSupport}
                </Link>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Past-due subscriptions</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{overview.pastDue}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Failed payments</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{overview.failedPayments}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-[color:var(--color-muted)]">Cancellations</dt>
              <dd className="font-mono text-[color:var(--color-ink)]">{overview.canceled}</dd>
            </div>
          </dl>
          <Link
            href="/admin/customers"
            className="mt-3 inline-flex items-center gap-1 text-[11.5px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
          >
            Manage customers →
          </Link>
        </Panel>
      </div>
    </div>
  );
}
