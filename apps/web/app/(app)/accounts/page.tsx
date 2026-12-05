import type { Metadata } from 'next';
import Link from 'next/link';
import { Trash2, Wallet } from 'lucide-react';
import { Badge, Button, EmptyState, Field, Input, Notice, Select, Textarea } from '@/components/ui';
import { ConfirmSubmitButton } from '@/components/ui/confirm-submit';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listAccounts } from '@/lib/services/accounts';
import { listTrades } from '@/lib/services/trades';
import { ACCOUNT_TYPES, type Account } from '@htt/engine';
import { summarize } from '@htt/analytics';
import { cn, money, pct, pnlClass } from '@/lib/utils';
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
  const accountStats = new Map(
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
      const worstDayPnl = summary.worstDay?.pnl ?? null;
      const bestDayPnl = summary.bestDay?.pnl ?? null;

      return [account.id, { summary, equity, targetProgress, lossUsed, worstDayPnl, bestDayPnl }] as const;
    })
  );

  const activeCount = accounts.filter((account) => account.status === 'active').length;
  const limitCount = accounts.filter(
    (account) => account.profitTarget || account.maxLoss || account.dailyLossLimit || account.consistencyPct
  ).length;

  return (
    <div>
      <PageHeader
        title="Account Center"
        description={`${accounts.length} account${accounts.length === 1 ? '' : 's'} · ${activeCount} active · ${limitCount} with configured limits`}
      />

      {params.saved ? (
        <div className="mb-4">
          <Notice tone="success">Account saved.</Notice>
        </div>
      ) : null}
      {params.deleted ? (
        <div className="mb-4">
          <Notice tone="info">Account deleted.</Notice>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-4">
          <Notice tone="danger">Check the account details and try again.</Notice>
        </div>
      ) : null}

      <div className="mb-3 grid grid-cols-3 gap-px overflow-hidden rounded border border-[color:var(--color-line)] bg-[color:var(--color-line)]">
        {[
          ['Accounts', String(accounts.length), 'Broker, prop firm or backtest books'],
          ['Active', String(activeCount), 'Currently marked active'],
          ['Rule limits', String(limitCount), 'Profit target or loss limit recorded'],
        ].map(([label, value, note]) => (
          <div key={label} className="bg-[color:var(--color-panel)] p-3">
            <p className="text-[10.5px] uppercase tracking-[0.09em] text-[color:var(--color-muted-dim)]">{label}</p>
            <p className="mt-1 font-mono text-[18px] font-semibold text-[color:var(--color-ink)]">{value}</p>
            <p className="mt-0.5 hidden text-[10.5px] text-[color:var(--color-muted-dim)] sm:block">{note}</p>
          </div>
        ))}
      </div>

      <div className="grid min-w-0 gap-3 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <Panel
          title="Accounts"
          description="Each book keeps its own trades, balance and configured rule progress."
          actions={
            <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
              {ACCOUNT_TYPES.map((type) => type.label).join(' · ')}
            </span>
          }
        >
          {accounts.length === 0 ? (
            <EmptyState
              icon={<Wallet size={22} />}
              title="No trading accounts"
              description="Create an account for each broker, prop firm evaluation or backtest book so results stay separate."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-left text-[12.5px]">
                <thead className="border-b border-[color:var(--color-line)] text-[11px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Account</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 text-right font-medium">Net / equity</th>
                    <th className="py-2 pr-3 text-right font-medium">Trades</th>
                    <th className="py-2 pr-3 text-right font-medium">Win</th>
                    <th className="py-2 pr-3 text-right font-medium">PF</th>
                    <th className="py-2 pr-3 text-right font-medium">Max DD</th>
                    <th className="py-2 pr-3 font-medium">Rule progress</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const stats = accountStats.get(account.id)!;
                    const typeLabel =
                      ACCOUNT_TYPES.find((type) => type.value === account.type)?.label ?? account.type;
                    const statusTone =
                      account.status === 'active'
                        ? 'gain'
                        : account.status === 'failed'
                          ? 'loss'
                          : account.status === 'passed'
                            ? 'info'
                            : 'neutral';

                    return (
                      <tr
                        key={account.id}
                        className={cn(
                          'border-b border-[color:var(--color-line-soft)] last:border-0 hover:bg-[color:var(--color-line-soft)]',
                          editing?.id === account.id && 'bg-[color:var(--color-blue-500)]/[0.045]'
                        )}
                      >
                        <td className="max-w-[210px] py-2.5 pr-3">
                          <p className="truncate font-medium text-[color:var(--color-ink)]">{account.name}</p>
                          <p className="mt-0.5 truncate text-[10.5px] text-[color:var(--color-muted-dim)]">
                            {account.firm || 'Personal'} · {account.currency} · starting{' '}
                            {money(account.startingBalance, account.currency)}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge>{typeLabel}</Badge>
                            <Badge tone={statusTone}>{account.status}</Badge>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right">
                          <p className={cn('font-mono text-[13px] font-medium', pnlClass(stats.summary.netPnl))}>
                            {money(stats.summary.netPnl, account.currency, true)}
                          </p>
                          <p className="mt-0.5 font-mono text-[10.5px] text-[color:var(--color-muted-dim)]">
                            {money(stats.equity, account.currency)}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {stats.summary.count}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {pct(stats.summary.winRate)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {stats.summary.profitFactor != null ? stats.summary.profitFactor.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-[color:var(--color-muted)]">
                          {money(-stats.summary.maxDrawdown, account.currency)}
                        </td>
                        <td className="w-[168px] py-2.5 pr-3">
                          <AccountProgress
                            currency={account.currency}
                            profitTarget={account.profitTarget}
                            maxLoss={account.maxLoss}
                            dailyLossLimit={account.dailyLossLimit}
                            consistencyPct={account.consistencyPct}
                            targetProgress={stats.targetProgress}
                            lossUsed={stats.lossUsed}
                            worstDayPnl={stats.worstDayPnl}
                            bestDayPnl={stats.bestDayPnl}
                            netPnl={stats.summary.netPnl}
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/accounts?edit=${account.id}`}
                              className="text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
                            >
                              Edit
                            </Link>
                            <Link
                              href={`/ledger?account=${account.id}`}
                              className="text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
                            >
                              Ledger
                            </Link>
                            <form action={deleteAccountAction}>
                              <input type="hidden" name="id" value={account.id} />
                              <ConfirmSubmitButton
                                compact
                                disabled={!entitlement.active}
                                confirmText="Delete"
                                confirmLabel={`Confirm delete ${account.name}`}
                                ariaLabel={`Delete ${account.name}`}
                                description={`Deleting ${account.name} also deletes its trades and screenshots.`}
                              >
                                <Trash2 size={12} />
                              </ConfirmSubmitButton>
                            </form>
                          </div>
                          {account.notes ? (
                            <p className="mt-1 max-w-[230px] truncate text-[10.5px] text-[color:var(--color-muted-dim)]" title={account.notes}>
                              {account.notes}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        </div>

        <Panel
          className="2xl:sticky 2xl:top-[72px] 2xl:self-start"
          title={editing ? `Edit ${editing.name}` : 'New account'}
          description="Limits are recorded for information — the journal does not enforce a firm's rules."
        >
          <AccountForm account={editing} readOnly={!entitlement.active} />
        </Panel>
      </div>
    </div>
  );
}

function AccountProgress({
  currency,
  profitTarget,
  maxLoss,
  dailyLossLimit,
  consistencyPct,
  targetProgress,
  lossUsed,
  worstDayPnl,
  bestDayPnl,
  netPnl,
}: {
  currency: string;
  profitTarget: number | null;
  maxLoss: number | null;
  dailyLossLimit: number | null;
  consistencyPct: number | null;
  targetProgress: number | null;
  lossUsed: number | null;
  worstDayPnl: number | null;
  bestDayPnl: number | null;
  netPnl: number;
}) {
  const hasDailyLimit = dailyLossLimit != null && dailyLossLimit > 0;
  const hasConsistency = consistencyPct != null && consistencyPct > 0;

  if (targetProgress == null && lossUsed == null && !hasDailyLimit && !hasConsistency) {
    return <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">No limits set</span>;
  }

  const worstDayLoss = worstDayPnl != null && worstDayPnl < 0 ? Math.abs(worstDayPnl) : 0;
  const dailyLossRatio = hasDailyLimit ? Math.max(0, Math.min(1, worstDayLoss / dailyLossLimit)) : null;
  const dailyLossBreached = hasDailyLimit && worstDayLoss > dailyLossLimit;

  const bestDaySharePct =
    hasConsistency && netPnl > 0 && bestDayPnl != null ? Math.max(0, (bestDayPnl / netPnl) * 100) : null;
  const consistencyBreached = bestDaySharePct != null && consistencyPct != null && bestDaySharePct > consistencyPct;
  const consistencyRatio =
    bestDaySharePct != null && consistencyPct != null ? Math.max(0, Math.min(1, bestDaySharePct / consistencyPct)) : null;

  return (
    <div className="space-y-1.5">
      {targetProgress != null && profitTarget != null ? (
        <div>
          <div className="flex justify-between gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
            <span>Profit</span>
            <span className="font-mono">{pct(targetProgress, 1)}</span>
          </div>
          <div
            className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]"
            role="progressbar"
            aria-label="Profit target progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(targetProgress * 100)}
            title={`${pct(targetProgress, 1)} of ${money(profitTarget, currency)}`}
          >
            <div className="h-full bg-[color:var(--color-gain)]" style={{ width: `${targetProgress * 100}%` }} />
          </div>
        </div>
      ) : null}
      {lossUsed != null && maxLoss != null ? (
        <div>
          <div className="flex justify-between gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
            <span>Drawdown</span>
            <span className="font-mono">{pct(lossUsed, 1)}</span>
          </div>
          <div
            className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]"
            role="progressbar"
            aria-label="Drawdown budget used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(lossUsed * 100)}
            title={`${pct(lossUsed, 1)} of ${money(maxLoss, currency)}`}
          >
            <div className="h-full bg-[color:var(--color-loss)]" style={{ width: `${lossUsed * 100}%` }} />
          </div>
        </div>
      ) : null}
      {hasDailyLimit && dailyLossRatio != null ? (
        <div>
          <div className="flex justify-between gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
            <span>Daily loss</span>
            <span className={cn('font-mono', dailyLossBreached && 'text-[color:var(--color-loss)]')}>
              {money(worstDayLoss, currency)} / {money(dailyLossLimit, currency)}
            </span>
          </div>
          <div
            className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]"
            role="progressbar"
            aria-label="Worst daily loss vs daily loss limit"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(dailyLossRatio * 100)}
            title={`Worst day loss ${money(worstDayLoss, currency)} of ${money(dailyLossLimit, currency)}`}
          >
            <div className="h-full bg-[color:var(--color-loss)]" style={{ width: `${dailyLossRatio * 100}%` }} />
          </div>
        </div>
      ) : null}
      {hasConsistency ? (
        <div>
          <div className="flex justify-between gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
            <span>Consistency</span>
            <span className={cn('font-mono', consistencyBreached && 'text-[color:var(--color-loss)]')}>
              {bestDaySharePct != null ? `${bestDaySharePct.toFixed(1)}%` : '—'} / {consistencyPct}%
            </span>
          </div>
          {consistencyRatio != null ? (
            <div
              className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]"
              role="progressbar"
              aria-label="Best day share vs consistency target"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(consistencyRatio * 100)}
              title={`Best day is ${bestDaySharePct!.toFixed(1)}% of net P&L (limit ${consistencyPct}%)`}
            >
              <div
                className={cn(
                  'h-full',
                  consistencyBreached ? 'bg-[color:var(--color-loss)]' : 'bg-[color:var(--color-blue-400)]'
                )}
                style={{ width: `${consistencyRatio * 100}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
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
          <Input
            id="startingBalance"
            name="startingBalance"
            type="number"
            step="any"
            min="0"
            defaultValue={account?.startingBalance ?? 0}
          />
        </Field>
        <Field label="Currency" htmlFor="currency">
          <Input
            id="currency"
            name="currency"
            maxLength={3}
            defaultValue={account?.currency ?? 'USD'}
            className="uppercase"
          />
        </Field>
        <Field label="Profit target" htmlFor="profitTarget">
          <Input
            id="profitTarget"
            name="profitTarget"
            type="number"
            step="any"
            defaultValue={account?.profitTarget ?? ''}
          />
        </Field>
        <Field label="Max loss" htmlFor="maxLoss">
          <Input id="maxLoss" name="maxLoss" type="number" step="any" defaultValue={account?.maxLoss ?? ''} />
        </Field>
        <Field label="Daily loss limit" htmlFor="dailyLossLimit">
          <Input
            id="dailyLossLimit"
            name="dailyLossLimit"
            type="number"
            step="any"
            defaultValue={account?.dailyLossLimit ?? ''}
          />
        </Field>
        <Field label="Consistency %" htmlFor="consistencyPct">
          <Input
            id="consistencyPct"
            name="consistencyPct"
            type="number"
            step="any"
            min="0"
            max="100"
            defaultValue={account?.consistencyPct ?? ''}
          />
        </Field>
      </div>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={3} defaultValue={account?.notes ?? ''} />
      </Field>
      <div className="flex items-center gap-2">
        <Button type="submit" className="flex-1" disabled={readOnly}>
          {account ? 'Save account' : 'Create account'}
        </Button>
        {account ? (
          <Link
            href="/accounts"
            className="inline-flex h-9 items-center rounded border border-[color:var(--color-line)] px-3 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            Cancel
          </Link>
        ) : null}
      </div>
    </form>
  );
}
