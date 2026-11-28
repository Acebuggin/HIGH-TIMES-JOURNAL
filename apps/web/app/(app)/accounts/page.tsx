import type { Metadata } from 'next';
import Link from 'next/link';
import { Trash2, Wallet } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, Notice, Select, Textarea } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listTrades } from '@/lib/services/trades';
import { ACCOUNT_TYPES, type Account } from '@htt/engine';
import { summarize } from '@htt/analytics';
import { money, pct, pnlClass } from '@/lib/utils';
import { deleteAccountAction, saveAccountAction } from '@/app/(app)/actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Account Center' };

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [accounts, trades, entitlement] = await Promise.all([
    listAccounts(user.id),
    listTrades(user.id, { limit: 20000 }),
    getEntitlement(user),
  ]);

  const editing = params.edit ? accounts.find((account) => account.id === params.edit) : undefined;

  return (
    <div>
      <PageHeader
        title="Account Center"
        description={`${accounts.length} account${accounts.length === 1 ? '' : 's'} · ${ACCOUNT_TYPES.map((type) => type.label).join(' · ')}`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Account saved.</Notice></div> : null}
      {params.deleted ? <div className="mb-4"><Notice tone="info">Account deleted.</Notice></div> : null}
      {params.error ? <div className="mb-4"><Notice tone="danger">Check the account details and try again.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {accounts.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="No trading accounts"
              description="Create an account for each broker, prop firm evaluation or backtest book so results stay separate."
            />
          ) : (
            accounts.map((account) => {
              const accountTrades = trades.filter((trade) => trade.accountId === account.id);
              const summary = summarize(accountTrades, user.timezone, account.startingBalance, user.sessionEnd);
              const equity = account.startingBalance + summary.netPnl;
              const targetProgress =
                account.profitTarget && account.profitTarget > 0
                  ? Math.max(0, Math.min(1, summary.netPnl / account.profitTarget))
                  : null;
              const lossUsed =
                account.maxLoss && account.maxLoss > 0
                  ? Math.max(0, Math.min(1, summary.maxDrawdown / account.maxLoss))
                  : null;

              return (
                <Card key={account.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-[14px] font-semibold text-white">{account.name}</h2>
                        <Badge>{ACCOUNT_TYPES.find((type) => type.value === account.type)?.label ?? account.type}</Badge>
                        <Badge tone={account.status === 'active' ? 'gain' : account.status === 'failed' ? 'loss' : 'neutral'}>
                          {account.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[color:var(--color-muted)]">
                        {account.firm || 'Personal'} · {account.currency} · starting {money(account.startingBalance, account.currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-lg font-semibold tnum ${pnlClass(summary.netPnl)}`}>
                        {money(summary.netPnl, account.currency, true)}
                      </p>
                      <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                        equity {money(equity, account.currency)}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-[11.5px] sm:grid-cols-4">
                    {[
                      ['Trades', String(summary.count)],
                      ['Win rate', pct(summary.winRate)],
                      ['Profit factor', summary.profitFactor != null ? summary.profitFactor.toFixed(2) : '—'],
                      ['Max DD', money(-summary.maxDrawdown, account.currency)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-2.5 py-2">
                        <dt className="text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">{label}</dt>
                        <dd className="mt-0.5 font-mono text-white">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  {targetProgress != null || lossUsed != null ? (
                    <div className="mt-3 space-y-2">
                      {targetProgress != null ? (
                        <div>
                          <div className="flex justify-between text-[10px] text-[color:var(--color-muted-dim)]">
                            <span>Profit target</span>
                            <span>{pct(targetProgress, 1)} of {money(account.profitTarget!, account.currency)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div className="h-full bg-[color:var(--color-gain)]" style={{ width: `${targetProgress * 100}%` }} />
                          </div>
                        </div>
                      ) : null}
                      {lossUsed != null ? (
                        <div>
                          <div className="flex justify-between text-[10px] text-[color:var(--color-muted-dim)]">
                            <span>Drawdown budget used</span>
                            <span>{pct(lossUsed, 1)} of {money(account.maxLoss!, account.currency)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                            <div className="h-full bg-[color:var(--color-loss)]" style={{ width: `${lossUsed * 100}%` }} />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-4 flex items-center gap-3 text-[11.5px]">
                    <Link href={`/accounts?edit=${account.id}`} className="text-[color:var(--color-blue-300)] hover:text-white">
                      Edit
                    </Link>
                    <Link href={`/ledger?account=${account.id}`} className="text-[color:var(--color-muted)] hover:text-white">
                      Ledger
                    </Link>
                    <form action={deleteAccountAction} className="ml-auto">
                      <input type="hidden" name="id" value={account.id} />
                      <Button type="submit" variant="ghost" size="sm" disabled={!entitlement.active} className="text-[color:var(--color-loss)]">
                        <Trash2 size={12} /> Delete
                      </Button>
                    </form>
                  </div>
                  {account.notes ? (
                    <p className="mt-2 text-[11px] leading-relaxed text-[color:var(--color-muted-dim)]">{account.notes}</p>
                  ) : null}
                </Card>
              );
            })
          )}
        </div>

        <Panel title={editing ? `Edit ${editing.name}` : 'New account'} description="Limits are recorded for info — the journal does not enforce a firm's rules.">
          <AccountForm account={editing} readOnly={!entitlement.active} />
        </Panel>
      </div>
    </div>
  );
}

function AccountForm({ account, readOnly }: { account?: Account; readOnly: boolean }) {
  return (
    <form action={saveAccountAction} className="space-y-3">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <Field label="Name" htmlFor="name">
        <Input id="name" name="name" defaultValue={account?.name ?? ''} required placeholder="Apex 50K Evaluation" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Firm" htmlFor="firm">
          <Input id="firm" name="firm" defaultValue={account?.firm ?? ''} placeholder="Apex Trader Funding" />
        </Field>
        <Field label="External ID" htmlFor="externalAccountId" hint="optional">
          <Input id="externalAccountId" name="externalAccountId" defaultValue={account?.externalAccountId ?? ''} />
        </Field>
        <Field label="Type" htmlFor="type">
          <Select id="type" name="type" defaultValue={account?.type ?? 'personal'}>
            {ACCOUNT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={account?.status ?? 'active'}>
            {['active', 'passed', 'failed', 'archived'].map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Starting balance" htmlFor="startingBalance">
          <Input id="startingBalance" name="startingBalance" type="number" step="any" min="0" defaultValue={account?.startingBalance ?? 0} />
        </Field>
        <Field label="Currency" htmlFor="currency">
          <Input id="currency" name="currency" maxLength={3} defaultValue={account?.currency ?? 'USD'} className="uppercase" />
        </Field>
        <Field label="Profit target" htmlFor="profitTarget">
          <Input id="profitTarget" name="profitTarget" type="number" step="any" defaultValue={account?.profitTarget ?? ''} />
        </Field>
        <Field label="Max loss" htmlFor="maxLoss">
          <Input id="maxLoss" name="maxLoss" type="number" step="any" defaultValue={account?.maxLoss ?? ''} />
        </Field>
        <Field label="Daily loss limit" htmlFor="dailyLossLimit">
          <Input id="dailyLossLimit" name="dailyLossLimit" type="number" step="any" defaultValue={account?.dailyLossLimit ?? ''} />
        </Field>
        <Field label="Consistency %" htmlFor="consistencyPct">
          <Input id="consistencyPct" name="consistencyPct" type="number" step="any" min="0" max="100" defaultValue={account?.consistencyPct ?? ''} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={3} defaultValue={account?.notes ?? ''} />
      </Field>
      <Button type="submit" className="w-full" disabled={readOnly}>
        {account ? 'Save account' : 'Create account'}
      </Button>
    </form>
  );
}
