import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '@/components/ui';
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
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-white">Business overview</h1>
        <Badge tone={overview.maintenanceMode ? 'warn' : 'gain'}>
          {overview.maintenanceMode ? 'Maintenance mode' : 'Live'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'MRR', value: money(overview.mrrCents / 100), note: `${overview.monthlyCount} monthly · ${overview.annualCount} annual` },
          { label: 'ARR (run rate)', value: money(overview.arrCents / 100), note: 'MRR × 12' },
          { label: 'Active subscribers', value: String(overview.activeSubscribers), note: `${overview.trialing} trialing · ${overview.pastDue} past due` },
          { label: 'Registered customers', value: String(overview.totalUsers), note: `${overview.newLast30Days} in last 30 days` },
          { label: 'New (30d)', value: String(overview.newLast30Days), note: 'registrations' },
          { label: 'Cancellations', value: String(overview.canceled), note: 'total canceled' },
          { label: 'Failed payments', value: String(overview.failedPayments), note: 'latest invoice failed' },
          { label: 'Refunds', value: String(overview.refunded), note: 'recorded refunds' },
        ].map((metric) => (
          <div key={metric.label} className="surface p-4">
            <p className="text-[9.5px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">{metric.label}</p>
            <p className="mt-1.5 text-xl font-semibold text-white tnum">{metric.value}</p>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted-dim)]">{metric.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Revenue mix</h2>
          <ul className="mt-3 space-y-2 text-[12px]">
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Monthly plan</span>
              <span className="font-mono text-white">{overview.monthlyCount} × $5</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Annual plan</span>
              <span className="font-mono text-white">{overview.annualCount} × $35</span>
            </li>
            <li className="flex justify-between border-t border-white/[0.06] pt-2">
              <span className="text-[color:var(--color-muted)]">Normalised MRR</span>
              <span className="font-mono text-white">{money(overview.mrrCents / 100)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Paid conversion</span>
              <span className="font-mono text-white">{pct(conversion)}</span>
            </li>
          </ul>
          <p className="mt-3 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
            Figures come from subscription rows in this database. No revenue is reported without a recorded
            subscription.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Platform usage</h2>
          <ul className="mt-3 space-y-2 text-[12px]">
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Trades stored</span>
              <span className="font-mono text-white">{num(overview.tradeCount, 0)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Screenshots</span>
              <span className="font-mono text-white">{num(overview.screenshotCount, 0)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Attachment storage</span>
              <span className="font-mono text-white">{bytes(overview.storageBytes)}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Verified emails</span>
              <span className="font-mono text-white">
                {overview.verifiedUsers}/{overview.totalUsers}
              </span>
            </li>
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-[13px] font-semibold text-white">Needs attention</h2>
          <ul className="mt-3 space-y-2 text-[12px]">
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Open support messages</span>
              <Link href="/admin/support" className="font-mono text-white hover:text-[color:var(--color-blue-300)]">
                {overview.openSupport}
              </Link>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Past-due subscriptions</span>
              <span className="font-mono text-white">{overview.pastDue}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Failed payments</span>
              <span className="font-mono text-white">{overview.failedPayments}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-[color:var(--color-muted)]">Cancellations</span>
              <span className="font-mono text-white">{overview.canceled}</span>
            </li>
          </ul>
          <Link href="/admin/customers" className="mt-4 inline-block text-[11.5px] text-[color:var(--color-blue-300)] hover:text-white">
            Manage customers →
          </Link>
        </Card>
      </div>
    </div>
  );
}
