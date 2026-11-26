import * as React from 'react';
import { BookOpen, Check, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/ui/toast';
import { SESSIONS } from '@/shared/instruments';
import { summarize } from '@/shared/analytics';
import type { Strategy } from '@/shared/types';
import { cn, friendlyError, money, pct, signedMoney } from '@/lib/utils';

interface Draft {
  name: string;
  description: string;
  entryRules: string;
  exitRules: string;
  riskManagement: string;
  confluences: string;
  sessions: string[];
  instruments: string[];
  checklistText: string;
  notes: string;
}

const EMPTY: Draft = {
  name: '',
  description: '',
  entryRules: '',
  exitRules: '',
  riskManagement: '',
  confluences: '',
  sessions: [],
  instruments: [],
  checklistText: '',
  notes: '',
};

export function Playbook() {
  const { strategies, trades, instruments, settings, saveStrategy, deleteStrategy } = useJournal();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Strategy | null>(null);
  const [draft, setDraft] = React.useState<Draft>(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<Strategy | null>(null);

  const stats = React.useMemo(
    () =>
      new Map(
        strategies.map((strategy) => {
          const list = trades.filter((trade) => trade.strategyId === strategy.id);
          return [strategy.id, summarize(list, settings.timezone, 0, settings.sessionEnd)] as const;
        })
      ),
    [strategies, trades, settings.timezone, settings.sessionEnd]
  );

  const openEditor = (strategy: Strategy | null) => {
    setEditing(strategy);
    setError(null);
    setDraft(
      strategy
        ? {
            name: strategy.name,
            description: strategy.description,
            entryRules: strategy.entryRules,
            exitRules: strategy.exitRules,
            riskManagement: strategy.riskManagement,
            confluences: strategy.confluences,
            sessions: strategy.sessions,
            instruments: strategy.instruments,
            checklistText: strategy.checklist.join('\n'),
            notes: strategy.notes,
          }
        : EMPTY
    );
    setOpen(true);
  };

  const save = async () => {
    if (!draft.name.trim()) {
      setError('Strategy name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveStrategy({
        id: editing?.id,
        name: draft.name.trim(),
        description: draft.description,
        entryRules: draft.entryRules,
        exitRules: draft.exitRules,
        riskManagement: draft.riskManagement,
        confluences: draft.confluences,
        sessions: draft.sessions,
        instruments: draft.instruments,
        checklist: draft.checklistText.split('\n').map((line) => line.trim()).filter(Boolean),
        notes: draft.notes,
      });
      toast({ title: editing ? 'Strategy updated' : 'Strategy created', tone: 'success' });
      setOpen(false);
    } catch (saveError) {
      setError(friendlyError(saveError));
    } finally {
      setSaving(false);
    }
  };

  const sorted = [...strategies].sort(
    (a, b) => (stats.get(b.id)?.netPnl ?? 0) - (stats.get(a.id)?.netPnl ?? 0)
  );

  return (
    <div className="page-enter">
      <PageHeader
        title="Playbook"
        subtitle="Codify your setups, then measure them against real trades."
        actions={
          <Button variant="primary" size="md" onClick={() => openEditor(null)}>
            <Plus className="h-3.5 w-3.5" /> New strategy
          </Button>
        }
      />

      {strategies.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<BookOpen className="h-4 w-4" />}
            title="Build your first playbook entry"
            description="Document the rules you actually trade. HTT links every strategy to its real performance, with sample-size context."
            action={<Button variant="primary" onClick={() => openEditor(null)}>Create strategy</Button>}
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {strategies.map((strategy) => {
              const stat = stats.get(strategy.id);
              const sample = stat?.count ?? 0;
              return (
                <Panel key={strategy.id} className="panel-hover flex flex-col overflow-hidden">
                  <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-4">
                    <button type="button" className="min-w-0 text-left" onClick={() => openEditor(strategy)}>
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-[13px] font-semibold text-[#F8FAFC]">{strategy.name}</h3>
                        {sample > 0 && sample < 20 ? <Badge tone="amber">Small sample</Badge> : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-[#A1A1AA]">
                        {strategy.description || 'No description yet.'}
                      </p>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Strategy actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEditor(strategy)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit strategy
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setDeleting(strategy)}>
                          <Trash2 className="h-3.5 w-3.5" /> Delete strategy
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="flex flex-wrap gap-1 px-4 pb-3">
                    {strategy.sessions.slice(0, 2).map((session) => (
                      <Badge key={session} tone="blue">{session}</Badge>
                    ))}
                    {strategy.instruments.slice(0, 4).map((instrument) => (
                      <Badge key={instrument} tone="outline"><span className="font-mono">{instrument}</span></Badge>
                    ))}
                  </div>

                  <div className="mt-auto grid grid-cols-4 gap-px border-t border-line-soft bg-[#1B2029]">
                    {[
                      ['Trades', String(sample)],
                      ['Win rate', pct(stat?.winRate ?? null, 0)],
                      ['Net', signedMoney(stat?.netPnl ?? 0, settings.currency)],
                      ['PF', stat?.profitFactor == null ? '—' : stat.profitFactor.toFixed(2)],
                    ].map(([label, value]) => (
                      <div key={label} className="bg-[#131722] px-2.5 py-2">
                        <p className="text-[8.5px] uppercase tracking-[0.06em] text-[#71717A]">{label}</p>
                        <p
                          className={cn(
                            'num mt-0.5 text-[10.5px]',
                            label === 'Net' ? ((stat?.netPnl ?? 0) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]') : 'text-[#D4D4D8]'
                          )}
                        >
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-line-soft px-4 py-2">
                    <span className="text-[9.5px] text-[#71717A]">
                      {strategy.checklist.length} checklist item{strategy.checklist.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditor(strategy)}
                      className="text-[10px] text-[#A1A1AA] transition-colors hover:text-ink"
                    >
                      Open playbook entry
                    </button>
                  </div>
                </Panel>
              );
            })}
          </div>

          <Panel className="mt-3">
            <PanelHeader
              title="Strategy comparison"
              subtitle="Lifetime realized performance · small samples are not proof of reliability"
            />
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Strategy</th>
                    <th className="text-right">Trades</th>
                    <th className="text-right">Win rate</th>
                    <th className="text-right">Net P&L</th>
                    <th className="text-right">Avg / trade</th>
                    <th className="text-right">Profit factor</th>
                    <th className="text-right">Avg R</th>
                    <th className="text-right">R sample</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((strategy) => {
                    const stat = stats.get(strategy.id);
                    return (
                      <tr key={strategy.id} className="cursor-pointer" onClick={() => openEditor(strategy)}>
                        <td className="text-[#F8FAFC]">
                          {strategy.name}
                          {stat && stat.count > 0 && stat.count < 20 ? (
                            <Badge tone="amber" className="ml-2">Sample &lt; 20</Badge>
                          ) : null}
                        </td>
                        <td className="num text-right text-[#A1A1AA]">{stat?.count ?? 0}</td>
                        <td className="num text-right text-[#A1A1AA]">{pct(stat?.winRate ?? null, 1)}</td>
                        <td className={cn('num text-right font-medium', (stat?.netPnl ?? 0) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                          {signedMoney(stat?.netPnl ?? 0, settings.currency)}
                        </td>
                        <td className="num text-right text-[#A1A1AA]">{signedMoney(stat?.expectancy ?? 0, settings.currency)}</td>
                        <td className="num text-right text-[#A1A1AA]">{stat?.profitFactor == null ? '—' : stat.profitFactor.toFixed(2)}</td>
                        <td className="num text-right text-[#A1A1AA]">{stat?.avgR == null ? '—' : `${stat.avgR}R`}</td>
                        <td className="num text-right text-[#647a93]">{stat?.rSample ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent wide className="max-w-[860px]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit playbook entry' : 'New playbook entry'}</DialogTitle>
            <DialogDescription>Write the rules you intend to trade. Real results are linked from the ledger.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label">Name</label>
                <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Opening Range Breakout" />
              </div>
              <div>
                <label className="field-label">Sessions</label>
                <div className="flex flex-wrap gap-1">
                  {SESSIONS.map((session) => {
                    const active = draft.sessions.includes(session);
                    return (
                      <button
                        key={session}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            sessions: active ? draft.sessions.filter((entry) => entry !== session) : [...draft.sessions, session],
                          })
                        }
                        className={cn(
                          'rounded-[5px] border px-1.5 py-0.5 text-[10px] transition-colors',
                          active
                            ? 'border-[#24405F] bg-[#1A2130] text-[#60A5FA]'
                            : 'border-[#242C3A] bg-[#131722] text-[#A1A1AA] hover:border-[#3A4354]'
                        )}
                      >
                        {session}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className="field-label">Description</label>
              <Textarea rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label">Entry rules</label>
                <Textarea rows={3} value={draft.entryRules} onChange={(event) => setDraft({ ...draft, entryRules: event.target.value })} />
              </div>
              <div>
                <label className="field-label">Exit rules</label>
                <Textarea rows={3} value={draft.exitRules} onChange={(event) => setDraft({ ...draft, exitRules: event.target.value })} />
              </div>
              <div>
                <label className="field-label">Risk management</label>
                <Textarea rows={2} value={draft.riskManagement} onChange={(event) => setDraft({ ...draft, riskManagement: event.target.value })} />
              </div>
              <div>
                <label className="field-label">Required confluences</label>
                <Textarea rows={2} value={draft.confluences} onChange={(event) => setDraft({ ...draft, confluences: event.target.value })} />
              </div>
            </div>

            <div>
              <label className="field-label">Instruments</label>
              <div className="flex flex-wrap gap-1">
                {instruments.map((instrument) => {
                  const active = draft.instruments.includes(instrument.symbol);
                  return (
                    <button
                      key={instrument.symbol}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          instruments: active
                            ? draft.instruments.filter((entry) => entry !== instrument.symbol)
                            : [...draft.instruments, instrument.symbol],
                        })
                      }
                      className={cn(
                        'rounded-[5px] border px-1.5 py-0.5 font-mono text-[10px] transition-colors',
                        active
                          ? 'border-[#24405F] bg-[#1A2130] text-[#60A5FA]'
                          : 'border-[#242C3A] bg-[#131722] text-[#A1A1AA] hover:border-[#3A4354]'
                      )}
                    >
                      {instrument.symbol}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label">Checklist (one per line)</label>
                <Textarea
                  rows={4}
                  value={draft.checklistText}
                  onChange={(event) => setDraft({ ...draft, checklistText: event.target.value })}
                  placeholder={'15-minute range defined\nHTF bias documented\nRisk ≤ 1R'}
                />
              </div>
              <div>
                <label className="field-label">Personal notes</label>
                <Textarea rows={4} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
              </div>
            </div>

            {editing ? (
              <div className="rounded-[8px] border border-[#242C3A] bg-[#0E1118] px-3 py-2.5">
                <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">Lifetime performance</p>
                <div className="mt-1.5 flex flex-wrap gap-4 text-[11px] text-[#A1A1AA]">
                  <span>{stats.get(editing.id)?.count ?? 0} trades</span>
                  <span>{pct(stats.get(editing.id)?.winRate ?? null, 1)} win rate</span>
                  <span className={cn('num', (stats.get(editing.id)?.netPnl ?? 0) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                    {signedMoney(stats.get(editing.id)?.netPnl ?? 0, settings.currency)} net
                  </span>
                  <span>{money(stats.get(editing.id)?.expectancy ?? 0)} expectancy</span>
                </div>
              </div>
            ) : null}

            {error ? <p className="rounded-[7px] border border-[#4A2229] bg-[#2A1416] px-3 py-2 text-[11px] text-[#F87171]">{error}</p> : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={save} loading={saving}>
              <Check className="h-3.5 w-3.5" />
              {editing ? 'Save changes' : 'Create strategy'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => (!next ? setDeleting(null) : undefined)}
        title={`Delete ${deleting?.name ?? 'strategy'}?`}
        description="Trades linked to this strategy will be kept and become unassigned. This cannot be undone."
        confirmLabel="Delete strategy"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteStrategy(deleting.id);
            toast({ title: 'Strategy deleted', tone: 'success' });
            setDeleting(null);
          } catch (deleteError) {
            toast({ title: 'Could not delete strategy', description: friendlyError(deleteError), tone: 'error' });
          }
        }}
      />
    </div>
  );
}
