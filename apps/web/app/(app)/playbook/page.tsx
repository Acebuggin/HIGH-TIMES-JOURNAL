import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, Notice, Textarea } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listStrategies } from '@/lib/services/strategies';
import { listTrades } from '@/lib/services/trades';
import { summarize } from '@htt/analytics';
import { money, pct, pnlClass } from '@/lib/utils';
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

  return (
    <div>
      <PageHeader
        title="Strategy Playbook"
        description={`${strategies.length} playbook${strategies.length === 1 ? '' : 's'} · written rules first, performance second`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Playbook saved.</Notice></div> : null}
      {params.deleted ? <div className="mb-4"><Notice tone="info">Playbook deleted. Trades that used it are now unassigned.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {strategies.length === 0 ? (
            <EmptyState
              icon={<BookOpen size={22} />}
              title="Write your first playbook"
              description="Describe the entry, exit, risk rules and checklist for one setup. Then tag trades with it and compare the results."
            />
          ) : (
            strategies.map((strategy) => {
              const tagged = trades.filter((trade) => trade.strategyId === strategy.id);
              const summary = summarize(tagged, user.timezone, 0, user.sessionEnd);
              return (
                <Card key={strategy.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-[14px] font-semibold text-white">{strategy.name}</h2>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                        {strategy.description || 'No description yet.'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-base font-semibold tnum ${pnlClass(summary.netPnl)}`}>
                        {money(summary.netPnl, user.currency, true)}
                      </p>
                      <p className="text-[10px] text-[color:var(--color-muted-dim)]">
                        {summary.count} trades · {pct(summary.winRate)} win
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {[
                      ['Entry', strategy.entryRules],
                      ['Exit', strategy.exitRules],
                      ['Risk', strategy.riskManagement],
                      ['Confluences', strategy.confluences],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-2.5">
                        <p className="text-[9px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">{label}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                          {value || 'Not defined'}
                        </p>
                      </div>
                    ))}
                  </div>

                  {strategy.checklist.length > 0 ? (
                    <ul className="mt-3 space-y-1">
                      {strategy.checklist.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[11px] text-[color:var(--color-muted)]">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[color:var(--color-blue-400)]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {strategy.sessions.map((session) => (
                      <Badge key={session}>{session}</Badge>
                    ))}
                    {strategy.instruments.map((symbol) => (
                      <Badge key={symbol} tone="info">{symbol}</Badge>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center gap-3 text-[11.5px]">
                    <Link href={`/playbook?edit=${strategy.id}`} className="text-[color:var(--color-blue-300)] hover:text-white">
                      Edit
                    </Link>
                    <Link href={`/ledger?symbol=&account=`} className="text-[color:var(--color-muted)] hover:text-white">
                      View trades
                    </Link>
                    <form action={deleteStrategyAction} className="ml-auto">
                      <input type="hidden" name="id" value={strategy.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-[color:var(--color-loss)]" disabled={!entitlement.active}>
                        <Trash2 size={12} /> Delete
                      </Button>
                    </form>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <Panel title={editing ? `Edit ${editing.name}` : 'New playbook'} description="Rules you can hold yourself to.">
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
      <Button type="submit" className="w-full" disabled={readOnly}>
        {strategy ? 'Save playbook' : 'Create playbook'}
      </Button>
    </form>
  );
}
