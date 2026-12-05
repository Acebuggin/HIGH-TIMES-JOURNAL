import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Button, Input, Notice } from '@/components/ui';
import { PageHeader } from '@/components/terminal/widgets';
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
      <PageHeader
        title="Customers"
        description="Account status and subscription metadata. Trade content stays outside this console."
        actions={
          <form method="get" className="flex items-center gap-2">
            <Input
              name="q"
              defaultValue={params.q ?? ''}
              placeholder="Search email or name"
              className="w-[220px]"
              aria-label="Search customers"
            />
            <Button type="submit" size="sm" variant="secondary">
              Search
            </Button>
            {params.q ? (
              <Link
                href="/admin/customers"
                className="flex h-8 items-center px-1 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
              >
                Clear
              </Link>
            ) : null}
          </form>
        }
      />

      {params.updated ? (
        <div className="mb-3">
          <Notice tone="success">Customer updated.</Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-3">
          <Notice tone="danger">That change could not be applied.</Notice>
        </div>
      ) : null}

      <div className="surface overflow-x-auto p-0">
        <table className="w-full min-w-[980px] text-left text-[12.5px]">
          <thead className="sticky top-0 border-b border-[color:var(--color-line)] bg-[color:var(--color-rail)] text-[10px] uppercase tracking-[0.09em] text-[color:var(--color-muted-dim)]">
            <tr>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Customer</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Role</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Plan</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Period end</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Joined</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr
                key={customer.id}
                className="border-b border-[color:var(--color-line-soft)] last:border-0 hover:bg-[color:var(--color-line-soft)]"
              >
                <td className="px-3.5 py-2.5">
                  <p className="text-[color:var(--color-ink)]">{customer.displayName || '—'}</p>
                  <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">{customer.email}</p>
                  <div className="mt-1 flex gap-1">
                    {customer.emailVerified ? (
                      <Badge tone="gain">verified</Badge>
                    ) : (
                      <Badge tone="warn">unverified</Badge>
                    )}
                    {customer.suspended ? <Badge tone="loss">suspended</Badge> : null}
                    {customer.betaFeatures ? <Badge tone="gain">beta</Badge> : null}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-[color:var(--color-muted)]">{customer.role}</td>
                <td className="px-3 py-2.5 text-[color:var(--color-muted)]">{customer.plan ?? '—'}</td>
                <td className="px-3 py-2.5">
                  <Badge
                    tone={customer.status === 'active' ? 'gain' : customer.status ? 'warn' : 'neutral'}
                  >
                    {customer.status ?? 'none'}
                  </Badge>
                  {customer.cancelAtPeriodEnd ? (
                    <p className="mt-1 text-[10px] text-amber-300">ends soon</p>
                  ) : null}
                </td>
                <td className="px-3 py-2.5 font-mono text-[10.5px] text-[color:var(--color-muted)]">
                  {customer.currentPeriodEnd ? formatDate(customer.currentPeriodEnd) : '—'}
                </td>
                <td className="px-3 py-2.5 font-mono text-[10.5px] text-[color:var(--color-muted)]">
                  {formatDate(customer.createdAt)}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <form action={suspendCustomerAction}>
                      <input type="hidden" name="userId" value={customer.id} />
                      <input type="hidden" name="action" value={customer.suspended ? 'restore' : 'suspend'} />
                      <Button
                        type="submit"
                        size="sm"
                        variant={customer.suspended ? 'secondary' : 'danger'}
                        disabled={customer.id === admin.id}
                      >
                        {customer.suspended ? 'Restore' : 'Suspend'}
                      </Button>
                    </form>
                    <form action={toggleFeatureFlagAction} className="flex items-center">
                      <input type="hidden" name="userId" value={customer.id} />
                      <input type="hidden" name="flag" value="beta_features" />
                      <input type="hidden" name="value" value={customer.betaFeatures ? 'off' : 'on'} />
                      <Button type="submit" size="sm" variant="ghost">
                        {customer.betaFeatures ? 'Disable beta' : 'Enable beta'}
                      </Button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] pb-2">
        <p className="text-[10.5px] leading-relaxed text-[color:var(--color-muted-dim)]">
          Showing {customers.length} account{customers.length === 1 ? '' : 's'}
          {customers.length === 100 ? ' (most recent 100; search to narrow)' : ''}. Suspension keeps records
          readable and exportable and only blocks new writes.
        </p>
        <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">
          Monthly {money(5)} · annual {money(35)} · payment instruments are never shown.
        </p>
      </div>
    </div>
  );
}
