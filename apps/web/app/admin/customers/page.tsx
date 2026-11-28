import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Card, Input, Notice } from '@/components/ui';
import { listCustomers } from '@/lib/services/admin';
import { requireAdmin } from '@/lib/auth/session';
import { formatDate, money } from '@/lib/utils';
import { suspendCustomerAction, toggleFeatureFlagAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin customers' };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; updated?: string; error?: string }>;
}) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const customers = await listCustomers(params.q);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-white">Customers</h1>
        <form method="get" className="flex gap-2">
          <Input name="q" defaultValue={params.q ?? ''} placeholder="Search email or name" className="h-9 w-[240px] text-[12px]" />
          <button type="submit" className="h-9 rounded-lg bg-white/[0.06] px-3 text-[12px] text-white hover:bg-white/[0.1]">
            Search
          </button>
          {params.q ? (
            <Link href="/admin/customers" className="flex h-9 items-center px-2 text-[12px] text-[color:var(--color-muted)] hover:text-white">
              Clear
            </Link>
          ) : null}
        </form>
      </div>

      {params.updated ? <div className="mb-4"><Notice tone="success">Customer updated.</Notice></div> : null}
      {params.error ? <div className="mb-4"><Notice tone="danger">That change could not be applied.</Notice></div> : null}

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[900px] text-left text-[11.5px]">
          <thead className="border-b border-[color:var(--color-line)] bg-white/[0.02] text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">
            <tr>
              <th className="px-4 py-2.5 font-medium">Customer</th>
              <th className="px-3 py-2.5 font-medium">Role</th>
              <th className="px-3 py-2.5 font-medium">Plan</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Period end</th>
              <th className="px-3 py-2.5 font-medium">Joined</th>
              <th className="px-3 py-2.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id} className="border-b border-white/[0.04] last:border-0">
                <td className="px-4 py-2.5">
                  <p className="text-white">{customer.displayName || '—'}</p>
                  <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">{customer.email}</p>
                  <div className="mt-1 flex gap-1">
                    {customer.emailVerified ? <Badge tone="gain">verified</Badge> : <Badge tone="warn">unverified</Badge>}
                    {customer.suspended ? <Badge tone="loss">suspended</Badge> : null}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-[color:var(--color-muted)]">{customer.role}</td>
                <td className="px-3 py-2.5 text-[color:var(--color-muted)]">{customer.plan ?? '—'}</td>
                <td className="px-3 py-2.5">
                  <Badge tone={customer.status === 'active' ? 'gain' : customer.status ? 'warn' : 'neutral'}>
                    {customer.status ?? 'none'}
                  </Badge>
                  {customer.cancelAtPeriodEnd ? <p className="mt-1 text-[9.5px] text-amber-300">ends soon</p> : null}
                </td>
                <td className="px-3 py-2.5 font-mono text-[10.5px] text-[color:var(--color-muted)]">
                  {customer.currentPeriodEnd ? formatDate(customer.currentPeriodEnd) : '—'}
                </td>
                <td className="px-3 py-2.5 font-mono text-[10.5px] text-[color:var(--color-muted)]">{formatDate(customer.createdAt)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <form action={suspendCustomerAction}>
                      <input type="hidden" name="userId" value={customer.id} />
                      <input type="hidden" name="action" value={customer.suspended ? 'restore' : 'suspend'} />
                      <Button type="submit" size="sm" variant={customer.suspended ? 'secondary' : 'danger'} disabled={customer.id === admin.id}>
                        {customer.suspended ? 'Restore' : 'Suspend'}
                      </Button>
                    </form>
                    <form action={toggleFeatureFlagAction} className="flex items-center gap-1">
                      <input type="hidden" name="userId" value={customer.id} />
                      <input type="hidden" name="flag" value="beta_features" />
                      <input type="hidden" name="value" value="on" />
                      <Button type="submit" size="sm" variant="ghost">
                        Beta on
                      </Button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <p className="mt-3 text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
        {customers.length} account{customers.length === 1 ? '' : 's'} shown. Suspension keeps the customer&apos;s records
        readable and exportable; it only blocks new writes. Trade content is not displayed in this console.
      </p>

      <div className="mt-4">
        <Card className="p-4">
          <p className="text-[11px] text-[color:var(--color-muted)]">
            Subscription amounts: monthly {money(5)} · annual {money(35)}. Use the billing portal as the customer to
            issue refunds or change cards — this console never shows payment instrument details.
          </p>
        </Card>
      </div>
    </div>
  );
}
