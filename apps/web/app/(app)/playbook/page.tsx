import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Trash2 } from 'lucide-react';
import { Badge, Button, EmptyState, Field, Input, Notice, Textarea } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listStrategies } from '@/lib/services/strategies';
import { listTrades } from '@/lib/services/trades';
import { summarize } from '@htt/analytics';
import { money, num, pct, pnlClass } from '@/lib/utils';
import { deleteStrategyAction, saveStrategyAction } from '@/app/(app)/actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Strategy Playbook' };

export default async function PlaybookPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; saved?: string; deleted?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [strategies, trades, entitlement] = await Promise.all([
    listStrategies(user.id),
    listTrades(user.id, { limit: 20000 }),
    getEntitlement(user),
  ]);

  const editing = params.edit ? strategies.find((strategy) => strategy.id === params.edit) : undefined;
  const performance = strategies
    .map((strategy) => {
      const tagged = trades.filter((trade) => trade.strategyId === strategy.id);
      return { strategy, summary: summarize(tagged, user.timezone, 0, user.sessionEnd) };
    })
    .sort((a, b) => b.summary.netPnl - a.summary.netPnl);

  return (
    <div>
      <PageHeader
        title="Strategy Playbook"
        description={`${strategies.length} playbook${strategies.length === 1 ? '' : 's'} · written rules first, performance second`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Playbook saved.</Notice></div> : null}
      {params.deleted ? <div className="mb-4"><Notice tone="info">Playbook deleted. Trades that used it are now unassigned.</Notice></div> : null}

      {strategies.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Write your first playbook"
          description="Describe the entry, exit, risk rules and checklist for one setup. Then tag trades with it and compare the results."
        />
      ) : (
        <section className="mb-4 overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">Performance comparison</h2>
              <p className="mt-0.5 text-[11.5px] text-[color:var(--color-muted)]">
                Sorted by net P&amp;L. Every ratio shows the number of tagged trades behind it.
              </p>
            </div>
            <Badge tone="neutral">{trades.length} trades in scope</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[12.5px]">
              <thead className="border-b border-[color:var(--color-line)] text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                <tr>
                  <th className="px-4 py-2 font-medium">Playbook</th>
                  <th className="px-3 py-2 text-right font-medium">Trades</th>
                  <th className="px-3 py-2 text-right font-medium">Net P&amp;L</th>
                  <th className="px-3 py-2 text-right font-medium">Win rate</th>
                  <th className="px-3 py-2 text-right font-medium">PF</th>
                  <th className="px-3 py-2 text-right font-medium">Expectancy</th>
                  <th className="px-3 py-2 text-right font-medium">Avg R</th>
                  <th className="px-4 py-2 text-right font-medium">Rules</th>
                </tr>
              </thead>
              <tbody>
                {performance.map(({ strategy, summary }) => (
                  <tr key={strategy.id} className="border-b border-[color:var(--color-line-soft)] last:border-0 hover:bg-[color:var(--color-line-soft)]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/playbook?edit=${strategy.id}`}
                        className="font-medium text-[color:var(--color-ink)] hover:text-[color:var(--color-blue-300)]"
                      >
                        {strategy.name}
                      </Link>
                      <p className="max-w-[240px] truncate text-[10.5px] text-[color:var(--color-muted-dim)]">
                        {strategy.description || 'No description'}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[color:var(--color-muted)]">{summary.count}</td>
                    <td className={`px-3 py-3 text-right font-mono ${pnlClass(summary.netPnl)}`}>
                      {money(summary.netPnl, user.currency, true)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[color:var(--color-muted)]">{pct(summary.winRate)}</td>
                    <td className="px-3 py-3 text-right font-mono text-[color:var(--color-muted)]">
                      {summary.profitFactor != null ? num(summary.profitFactor) : '—'}
                    </td>
                    <td className={`px-3 py-3 text-right font-mono ${pnlClass(summary.expectancy)}`}>
                      {money(summary.expectancy, user.currency, true)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[color:var(--color-muted)]">
                      {summary.avgR != null ? `${num(summary.avgR)}R` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-[11px] text-[color:var(--color-muted-dim)]">
                      {summary.count === 0 ? 'No sample' : `${summary.count} tagged`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="space-y-3">
          {performance.map(({ strategy, summary }) => (
            <section key={strategy.id} className="rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--color-line-soft)] px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[13.5px] font-semibold text-[color:var(--color-ink)]">{strategy.name}</h2>
                    {strategy.sessions.map((session) => <Badge key={session}>{session}</Badge>)}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                    {strategy.description || 'No description yet.'}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-mono text-[14px] font-semibold ${pnlClass(summary.netPnl)}`}>
                    {money(summary.netPnl, user.currency, true)}
                  </p>
                  <p className="text-[10px] text-[color:var(--color-muted-dim)]">
                    {summary.count} trades · {pct(summary.winRate)} win
                  </p>
                </div>
              </div>

              <div className="grid gap-x-6 gap-y-3 px-4 py-3 sm:grid-cols-2">
                {[
                  ['Entry', strategy.entryRules],
                  ['Exit', strategy.exitRules],
                  ['Risk', strategy.riskManagement],
                  ['Confluences', strategy.confluences],
                ].map(([label, value]) => (
                  <div key={label} className="border-b border-[color:var(--color-line-soft)] pb-2.5 last:border-0 sm:[&:nth-last-child(-n+2)]:border-0 sm:[&:nth-last-child(-n+2)]:pb-0">
                    <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">{label}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                      {value || 'Not defined'}
                    </p>
                  </div>
                ))}
              </div>

              {strategy.checklist.length > 0 ? (
                <ul className="grid gap-1 border-t border-[color:var(--color-line-soft)] px-4 py-2.5 sm:grid-cols-2">
                  {strategy.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[11px] text-[color:var(--color-muted)]">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 border-t border-[color:var(--color-line-soft)] px-4 py-2.5">
                {strategy.instruments.map((symbol) => (
                  <Badge key={symbol} tone="info">{symbol}</Badge>
                ))}
                <div className="ml-auto flex items-center gap-3 text-[11.5px]">
                  <Link href={`/playbook?edit=${strategy.id}`} className="text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                    Edit rules
                  </Link>
                  <form action={deleteStrategyAction}>
                    <input type="hidden" name="id" value={strategy.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      className="text-[color:var(--color-loss)]"
                      disabled={!entitlement.active}
                    >
                      <Trash2 size={12} /> Delete
                    </Button>
                  </form>
                </div>
              </div>
            </section>
          ))}
        </div>

        <Panel
          title={editing ? `Edit ${editing.name}` : 'New playbook'}
          description="Rules you can hold yourself to."
          className="xl:sticky xl:top-[72px]"
        >
          <StrategyForm strategy={editing} readOnly={!entitlement.active} />
        </Panel>
      </div>
    </div>
  );
}

function StrategyForm({
  strategy,
  readOnly,
}: {
  strategy?: { id: string; name: string; description: string; entryRules: string; exitRules: string; riskManagement: string; confluences: string; sessions: string[]; instruments: string[]; checklist: string[]; notes: string };
  readOnly: boolean;
}) {
  return (
    <form action={saveStrategyAction} className="space-y-3">
      {strategy ? <input type="hidden" name="id" value={strategy.id} /> : null}
      <Field label="Name" htmlFor="name">
        <Input id="name" name="name" defaultValue={strategy?.name ?? ''} required placeholder="Opening range breakout" />
      </Field>
      <Field label="Description" htmlFor="description">
        <Textarea id="description" name="description" rows={2} defaultValue={strategy?.description ?? ''} />
      </Field>
      <Field label="Entry rules" htmlFor="entryRules">
        <Textarea id="entryRules" name="entryRules" rows={3} defaultValue={strategy?.entryRules ?? ''} />
      </Field>
      <Field label="Exit rules" htmlFor="exitRules">
        <Textarea id="exitRules" name="exitRules" rows={3} defaultValue={strategy?.exitRules ?? ''} />
      </Field>
      <Field label="Risk management" htmlFor="riskManagement">
        <Textarea id="riskManagement" name="riskManagement" rows={2} defaultValue={strategy?.riskManagement ?? ''} />
      </Field>
      <Field label="Confluences" htmlFor="confluences">
        <Textarea id="confluences" name="confluences" rows={2} defaultValue={strategy?.confluences ?? ''} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sessions" htmlFor="sessions" hint="comma separated">
          <Input id="sessions" name="sessions" defaultValue={(strategy?.sessions ?? []).join(', ')} />
        </Field>
        <Field label="Instruments" htmlFor="instruments" hint="comma separated">
          <Input id="instruments" name="instruments" defaultValue={(strategy?.instruments ?? []).join(', ')} />
        </Field>
      </div>
      <Field label="Checklist" htmlFor="checklist" hint="one item per line">
        <Textarea id="checklist" name="checklist" rows={4} defaultValue={(strategy?.checklist ?? []).join('\n')} />
      </Field>
      <Field label="Notes" htmlFor="notes">
        <Textarea id="notes" name="notes" rows={3} defaultValue={strategy?.notes ?? ''} />
      </Field>
      <Button type="submit" className="w-full" disabled={readOnly}>
        {strategy ? 'Save playbook' : 'Create playbook'}
      </Button>
    </form>
  );
}
