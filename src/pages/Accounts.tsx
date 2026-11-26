import * as React from 'react';
import {
  ArrowUpRight,
  Building2,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader, EmptyState, SectionLabel } from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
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
import { ACCOUNT_TYPES, PROP_FIRMS, firmShort } from '@/shared/instruments';
import { dayBuckets, summarize, todayInTz, tradingDayInTz } from '@/shared/analytics';
import { effectivePnl } from '@/shared/calc';
import type { Account } from '@/shared/types';
import { cn, friendlyError, money, pct, signedMoney } from '@/lib/utils';

interface AccountDraft {
  name: string;
  firm: string;
  firmChoice: string;
  externalAccountId: string;
  type: Account['type'];
  status: Account['status'];
  startingBalance: string;
  profitTarget: string;
  maxLoss: string;
  dailyLossLimit: string;
  consistencyPct: string;
  currency: string;
  notes: string;
}

const EMPTY_DRAFT: AccountDraft = {
  name: '',
  firm: '',
  firmChoice: '',
  externalAccountId: '',
  type: 'personal',
  status: 'active',
  startingBalance: '0',
  profitTarget: '',
  maxLoss: '',
  dailyLossLimit: '',
  consistencyPct: '',
  currency: 'USD',
  notes: '',
};

const FIRM_OPTIONS = [
  { value: '', label: 'Unassigned / personal' },
  ...PROP_FIRMS.map((firm) => ({ value: firm.name, label: firm.name })),
  { value: 'other', label: 'Other firm / broker' },
];

export function Accounts() {
  const {
    accounts,
    trades,
    settings,
    saveAccount,
    deleteAccount,
    filters,
    setAccount,
    openTradeForm,
  } = useJournal();
  const { toast } = useToast();
  const [editing, setEditing] = React.useState<Account | null>(null);
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<AccountDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = React.useState(false);
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<Account | null>(null);

  const openEditor = (account: Account | null, presetFirm?: string) => {
    const firmValue = account?.firm ?? presetFirm ?? '';
    const knownFirm = PROP_FIRMS.some((firm) => firm.name === firmValue);
    setEditing(account);
    setGeneralError(null);
    setDraft(
      account
        ? {
            name: account.name,
            firm: account.firm,
            firmChoice: account.firm ? (knownFirm ? account.firm : 'other') : '',
            externalAccountId: account.externalAccountId ?? '',
            type: account.type,
            status: account.status,
            startingBalance: String(account.startingBalance),
            profitTarget: account.profitTarget == null ? '' : String(account.profitTarget),
            maxLoss: account.maxLoss == null ? '' : String(account.maxLoss),
            dailyLossLimit: account.dailyLossLimit == null ? '' : String(account.dailyLossLimit),
            consistencyPct: account.consistencyPct == null ? '' : String(account.consistencyPct),
            currency: account.currency,
            notes: account.notes,
          }
        : {
            ...EMPTY_DRAFT,
            firm: presetFirm ?? '',
            firmChoice: presetFirm ?? '',
            type: presetFirm ? 'evaluation' : 'personal',
          }
    );
    setOpen(true);
  };

  const submit = async () => {
    if (!draft.name.trim()) {
      setGeneralError('Account name is required.');
      return;
    }
    if (draft.firmChoice === 'other' && !draft.firm.trim()) {
      setGeneralError('Enter the firm or broker name, or choose Unassigned.');
      return;
    }
    setSaving(true);
    setGeneralError(null);
    try {
      const account = await saveAccount({
        id: editing?.id,
        name: draft.name.trim(),
        firm: draft.firmChoice === 'other' ? draft.firm.trim() : draft.firmChoice,
        externalAccountId: draft.externalAccountId.trim(),
        type: draft.type,
        status: draft.status,
        startingBalance: Number(draft.startingBalance) || 0,
        profitTarget: draft.profitTarget === '' ? null : Number(draft.profitTarget),
        maxLoss: draft.maxLoss === '' ? null : Number(draft.maxLoss),
        dailyLossLimit: draft.dailyLossLimit === '' ? null : Number(draft.dailyLossLimit),
        consistencyPct: draft.consistencyPct === '' ? null : Number(draft.consistencyPct),
        currency: draft.currency,
        notes: draft.notes,
      });
      toast({
        title: editing ? 'Account updated' : 'Account connected',
        description: `${account.name} is ready for trade logging.`,
        tone: 'success',
      });
      setOpen(false);
      if (!editing) setAccount(account.id);
    } catch (error) {
      setGeneralError(friendlyError(error));
    } finally {
      setSaving(false);
    }
  };

  const today = todayInTz(settings.timezone, settings.sessionEnd);
  const combined = React.useMemo(() => {
    const active = accounts.filter((account) => account.status !== 'archived');
    const list = trades.filter((trade) => active.some((account) => account.id === trade.accountId));
    const summary = summarize(list, settings.timezone, 0, settings.sessionEnd);
    const starting = active.reduce((sum, account) => sum + account.startingBalance, 0);
    return { summary, starting, active, list };
  }, [accounts, trades, settings.timezone, settings.sessionEnd]);

  const firmCards = React.useMemo(
    () =>
      PROP_FIRMS.map((firm) => {
        const firmAccounts = accounts.filter(
          (account) => account.firm.toLowerCase() === firm.name.toLowerCase()
        );
        const accountIds = new Set(firmAccounts.map((account) => account.id));
        const firmTrades = trades.filter((trade) => accountIds.has(trade.accountId));
        const netPnl = firmTrades.reduce((sum, trade) => sum + effectivePnl(trade), 0);
        const capital = firmAccounts.reduce((sum, account) => sum + account.startingBalance, 0);
        return { firm, accounts: firmAccounts, netPnl, capital };
      }),
    [accounts, trades]
  );

  const connectedFirmCount = firmCards.filter((card) => card.accounts.length > 0).length;

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Account network"
        title="Firms & Accounts"
        subtitle="Connect each prop-firm or personal account once, then log every trade against the right firm, account and rules."
        actions={
          <Button variant="primary" size="md" onClick={() => openEditor(null)}>
            <Plus className="h-3.5 w-3.5" /> Connect account
          </Button>
        }
      />

      <section className="mb-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel>Prop firms</SectionLabel>
          <span className="num text-[10.5px] text-faint">
            {connectedFirmCount} / {PROP_FIRMS.length} connected
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {firmCards.map(({ firm, accounts: firmAccounts, netPnl, capital }) => {
            const connected = firmAccounts.length > 0;
            return (
              <Panel key={firm.id} className="panel-hover p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-[#0E1118] text-[9.5px] font-semibold tracking-[0.08em] text-accent-soft">
                    {firm.short}
                  </div>
                  <Badge tone={connected ? 'blue' : 'outline'}>
                    {connected ? `${firmAccounts.length} connected` : 'Not connected'}
                  </Badge>
                </div>
                <p className="mt-3 truncate text-[13px] font-semibold text-ink">{firm.name}</p>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="num text-[10.5px] text-muted">
                    {connected ? money(capital, { compact: true }) : 'No accounts'}
                  </span>
                  <span
                    className={cn(
                      'num text-[11px] font-medium',
                      !connected ? 'text-faint' : netPnl > 0 ? 'text-pos' : netPnl < 0 ? 'text-neg' : 'text-faint'
                    )}
                  >
                    {connected ? signedMoney(netPnl, settings.currency) : '—'}
                  </span>
                </div>
                <Button
                  variant={connected ? 'secondary' : 'ghost'}
                  size="sm"
                  className="mt-3 w-full justify-between"
                  onClick={() => openEditor(null, firm.name)}
                >
                  {connected ? 'Add account' : 'Connect'}
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </Panel>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="xl:col-span-9">
          <PanelHeader title="Combined portfolio" subtitle="Active accounts · lifetime realized" />
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            <div className="bg-panel px-4 py-3.5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-faint">Realized net</p>
              <p
                className={cn(
                  'num mt-1 text-[24px] font-semibold tracking-[-0.03em]',
                  combined.summary.netPnl >= 0 ? 'text-pos' : 'text-neg'
                )}
              >
                {signedMoney(combined.summary.netPnl, settings.currency)}
              </p>
            </div>
            <div className="bg-panel px-4 py-3.5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-faint">Calculated balance</p>
              <p className="num mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">
                {money(combined.starting + combined.summary.netPnl, { currency: settings.currency })}
              </p>
            </div>
            <div className="bg-panel px-4 py-3.5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-faint">Win rate</p>
              <p className="num mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">
                {pct(combined.summary.winRate, 1)}
              </p>
            </div>
            <div className="bg-panel px-4 py-3.5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-faint">Trades</p>
              <p className="num mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">
                {combined.summary.count}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5 text-[10px] text-muted">
            <span>{combined.active.length} active accounts</span>
            <span className="h-3 w-px bg-line" />
            <span>Starting capital {money(combined.starting, { currency: settings.currency })}</span>
            <span className="h-3 w-px bg-line" />
            <span>Fees {money(combined.summary.fees)}</span>
          </div>
        </Panel>

        <Panel className="xl:col-span-3">
          <PanelHeader title="Portfolio composition" subtitle="By account type" />
          <div className="space-y-2.5 px-4 py-4">
            {ACCOUNT_TYPES.map((type) => {
              const list = accounts.filter((account) => account.type === type.value);
              if (list.length === 0) return null;
              return (
                <div key={type.value} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[11px] text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    {type.label}
                  </span>
                  <span className="num text-[10.5px] text-faint">
                    {list.length} ·{' '}
                    {money(list.reduce((sum, account) => sum + account.startingBalance, 0), {
                      compact: true,
                    })}
                  </span>
                </div>
              );
            })}
            <div className="mt-2 rounded-[8px] border border-line bg-[#0E1118] px-2.5 py-2 text-[9.5px] leading-relaxed text-faint">
              <ShieldAlert className="mr-1 inline h-3 w-3" />
              Rules and limits are configured by you. They are not verified official firm rules, and firms
              use different drawdown and consistency definitions.
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <SectionLabel>Connected accounts</SectionLabel>
        <span className="text-[10.5px] text-faint">
          {accounts.length} account{accounts.length === 1 ? '' : 's'} · local records
        </span>
      </div>

      {accounts.length === 0 ? (
        <Panel className="mt-2">
          <EmptyState
            icon={<Wallet className="h-4 w-4" />}
            title="Connect your first trading account"
            description="Add the firm, account name and account ID. HTT stores the connection locally and uses it to attribute every trade."
            action={
              <Button variant="primary" onClick={() => openEditor(null)}>
                Connect account
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {accounts.map((account) => {
            const accountTrades = trades.filter((trade) => trade.accountId === account.id);
            const summary = summarize(
              accountTrades,
              settings.timezone,
              account.startingBalance,
              settings.sessionEnd
            );
            const balance = account.startingBalance + summary.netPnl;
            const targetProgress = account.profitTarget
              ? Math.max(0, summary.netPnl) / account.profitTarget
              : null;
            const lossUsage = account.maxLoss ? Math.max(0, -summary.netPnl) / account.maxLoss : null;
            const todayPnl = accountTrades
              .filter(
                (trade) =>
                  tradingDayInTz(trade.exitTime, settings.timezone, settings.sessionEnd) === today
              )
              .reduce((sum, trade) => sum + effectivePnl(trade), 0);
            const dailyUsage = account.dailyLossLimit
              ? Math.max(0, -todayPnl) / account.dailyLossLimit
              : null;
            const buckets = [...dayBuckets(accountTrades, settings.timezone, settings.sessionEnd).values()];
            const winningDays = buckets.map((bucket) => bucket.pnl).filter((pnl) => pnl > 0);
            const totalProfit = winningDays.reduce((sum, pnl) => sum + pnl, 0);
            const referenceConsistency = totalProfit > 0 ? Math.max(...winningDays) / totalProfit : null;
            const isActive = filters.accountId === account.id;

            return (
              <Panel key={account.id} className={cn('panel-hover overflow-hidden', isActive && 'border-accent/45')}>
                <div className="flex items-start justify-between gap-2 px-4 pb-3 pt-4">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-line bg-[#0E1118] text-[8.5px] font-semibold tracking-[0.06em] text-accent-soft">
                      {firmShort(account.firm)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-[13px] font-semibold text-ink">{account.name}</h3>
                        <Badge
                          tone={
                            account.type === 'evaluation'
                              ? 'amber'
                              : account.type === 'funded'
                                ? 'green'
                                : 'blue'
                          }
                        >
                          {ACCOUNT_TYPES.find((type) => type.value === account.type)?.label}
                        </Badge>
                        {account.status !== 'active' ? <Badge tone="outline">{account.status}</Badge> : null}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 truncate text-[10.5px] text-muted">
                        <span>{account.firm || 'Unassigned firm'}</span>
                        <span className="text-faint">·</span>
                        <span className="num text-faint">
                          {account.externalAccountId ? `ID ${account.externalAccountId}` : 'ID not recorded'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Account actions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => openTradeForm(null, account.id)}>
                        <Plus className="h-3.5 w-3.5" /> Log a trade
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => openEditor(account)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit connection
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAccount(isActive ? 'all' : account.id)}>
                        <Wallet className="h-3.5 w-3.5" /> {isActive ? 'Remove filter' : 'Filter to this account'}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem destructive onSelect={() => setDeleting(account)}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete account
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-baseline justify-between px-4">
                  <div>
                    <p className="text-[9px] font-medium uppercase tracking-[0.07em] text-faint">
                      Calculated balance
                    </p>
                    <p className="num mt-0.5 text-[22px] font-semibold tracking-[-0.025em] text-ink">
                      {money(balance, { currency: account.currency })}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'num text-[12.5px] font-medium',
                      summary.netPnl > 0 ? 'text-pos' : summary.netPnl < 0 ? 'text-neg' : 'text-muted'
                    )}
                  >
                    {signedMoney(summary.netPnl, account.currency)}
                  </span>
                </div>

                <div className="px-4 pb-3 pt-3">
                  <div className="flex items-center justify-between text-[10px] text-muted">
                    <span>Balance progression</span>
                    <span className="num">
                      {pct(account.startingBalance ? summary.netPnl / account.startingBalance : null, 1)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-[5px] overflow-hidden rounded-full bg-[#1A2130]">
                    <div
                      className={cn('h-full rounded-full', summary.netPnl >= 0 ? 'bg-pos' : 'bg-neg')}
                      style={{
                        width: `${Math.min(
                          100,
                          (Math.abs(summary.netPnl) / Math.max(1, account.startingBalance * 0.1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-line px-4 py-3">
                  {account.profitTarget ? (
                    <RuleRow
                      label="Profit target"
                      value={`${money(Math.max(0, summary.netPnl))} / ${money(account.profitTarget)}`}
                      progress={targetProgress}
                      tone="green"
                      reached={targetProgress != null && targetProgress >= 1}
                    />
                  ) : null}
                  {account.maxLoss ? (
                    <RuleRow
                      label="Max loss used"
                      value={`${money(Math.max(0, -summary.netPnl))} / ${money(account.maxLoss)}`}
                      progress={lossUsage}
                      tone="red"
                      reached={lossUsage != null && lossUsage >= 1}
                    />
                  ) : null}
                  {account.dailyLossLimit ? (
                    <RuleRow
                      label="Daily loss limit used today"
                      value={`${money(Math.max(0, -todayPnl))} / ${money(account.dailyLossLimit)}`}
                      progress={dailyUsage}
                      tone="amber"
                      reached={dailyUsage != null && dailyUsage >= 1}
                    />
                  ) : null}
                  <div className="flex items-center justify-between text-[10px] text-muted">
                    <span>Consistency</span>
                    <span className="num">
                      {account.consistencyPct != null ? `Target ${account.consistencyPct}%` : 'Not configured'}
                      {referenceConsistency != null
                        ? ` · HTT ref ${(referenceConsistency * 100).toFixed(0)}%`
                        : ''}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-px border-t border-line bg-line">
                  {[
                    ['Trades', String(summary.count)],
                    ['Win rate', pct(summary.winRate, 0)],
                    ['PF', summary.profitFactor == null ? '—' : summary.profitFactor.toFixed(2)],
                    ['Max DD', money(summary.maxDrawdown)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-panel px-2.5 py-2">
                      <p className="text-[8.5px] uppercase tracking-[0.06em] text-faint">{label}</p>
                      <p className="num mt-0.5 text-[10.5px] text-ink">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2">
                  <span className="flex items-center gap-1.5 text-[9.5px] text-faint">
                    <Link2 className="h-3 w-3" /> Local connection
                  </span>
                  <button
                    type="button"
                    onClick={() => openTradeForm(null, account.id)}
                    className="flex items-center gap-1 text-[10px] font-medium text-accent-soft transition-colors hover:text-ink"
                  >
                    Log a trade <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>

                {account.notes ? (
                  <p className="border-t border-line px-4 py-2 text-[9.5px] leading-relaxed text-faint">
                    {account.notes}
                  </p>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[640px]">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit account connection' : 'Connect account'}</DialogTitle>
            <DialogDescription>
              Link a prop-firm or personal account to HTT. Account IDs are stored locally and used to
              attribute trades.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="flex gap-2.5 rounded-[9px] border border-line bg-[#0E1118] px-3 py-2.5">
              <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-soft" />
              <p className="text-[10.5px] leading-relaxed text-muted">
                HTT does not sign in to firm portals or place orders. This connection keeps the firm,
                account ID and rule set together so every logged or imported trade lands in the right
                place. Confirm official rules with the firm.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label">Account name</label>
                <Input
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  placeholder="Apex 150K Evaluation"
                  autoFocus
                />
              </div>
              <div>
                <label className="field-label">Prop firm / broker</label>
                <Select
                  value={draft.firmChoice}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      firmChoice: value,
                      firm:
                        value === 'other'
                          ? PROP_FIRMS.some((firm) => firm.name === current.firm)
                            ? ''
                            : current.firm
                          : value,
                      type:
                        value && value !== 'other' && current.type === 'personal'
                          ? 'evaluation'
                          : current.type,
                    }))
                  }
                  options={FIRM_OPTIONS}
                />
              </div>
              <div>
                <label className="field-label">Account ID / login</label>
                <Input
                  className="input-mono"
                  value={draft.externalAccountId}
                  onChange={(event) => setDraft({ ...draft, externalAccountId: event.target.value })}
                  placeholder="APX-150K-4821"
                />
              </div>
              {draft.firmChoice === 'other' ? (
                <div className="sm:col-span-2">
                  <label className="field-label">Firm or broker name</label>
                  <Input
                    value={draft.firm}
                    onChange={(event) => setDraft({ ...draft, firm: event.target.value })}
                    placeholder="e.g. Interactive Brokers"
                  />
                </div>
              ) : null}
              <div>
                <label className="field-label">Account type</label>
                <Select
                  value={draft.type}
                  onValueChange={(value) => setDraft({ ...draft, type: value as Account['type'] })}
                  options={ACCOUNT_TYPES.map((type) => ({ value: type.value, label: type.label }))}
                />
              </div>
              <div>
                <label className="field-label">Status</label>
                <Select
                  value={draft.status}
                  onValueChange={(value) => setDraft({ ...draft, status: value as Account['status'] })}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'passed', label: 'Passed' },
                    { value: 'failed', label: 'Failed' },
                    { value: 'archived', label: 'Archived' },
                  ]}
                />
              </div>
              <div>
                <label className="field-label">Starting balance</label>
                <Input
                  type="number"
                  className="input-mono"
                  value={draft.startingBalance}
                  onChange={(event) => setDraft({ ...draft, startingBalance: event.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Currency</label>
                <Select
                  value={draft.currency}
                  onValueChange={(value) => setDraft({ ...draft, currency: value })}
                  options={[
                    { value: 'USD', label: 'USD — US Dollar' },
                    { value: 'EUR', label: 'EUR — Euro' },
                    { value: 'GBP', label: 'GBP — British Pound' },
                  ]}
                />
              </div>
              <div>
                <label className="field-label">Profit target</label>
                <Input
                  type="number"
                  className="input-mono"
                  value={draft.profitTarget}
                  onChange={(event) => setDraft({ ...draft, profitTarget: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Maximum loss</label>
                <Input
                  type="number"
                  className="input-mono"
                  value={draft.maxLoss}
                  onChange={(event) => setDraft({ ...draft, maxLoss: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Daily loss limit</label>
                <Input
                  type="number"
                  className="input-mono"
                  value={draft.dailyLossLimit}
                  onChange={(event) => setDraft({ ...draft, dailyLossLimit: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Consistency target (%)</label>
                <Input
                  type="number"
                  className="input-mono"
                  value={draft.consistencyPct}
                  onChange={(event) => setDraft({ ...draft, consistencyPct: event.target.value })}
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <label className="field-label">Notes</label>
              <Textarea
                rows={2}
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                placeholder="Rule set, payout buffer, reminders…"
              />
            </div>
            {generalError ? (
              <p className="rounded-[7px] border border-neg/35 bg-[#2A1416] px-3 py-2 text-[11px] text-neg">
                {generalError}
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} loading={saving}>
              {editing ? 'Save connection' : 'Connect account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => (!next ? setDeleting(null) : undefined)}
        title={`Delete ${deleting?.name ?? 'account'}?`}
        description="Accounts with recorded trades cannot be deleted. This only removes the account and its rules; your trades remain untouched."
        confirmLabel="Delete account"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteAccount(deleting.id);
            toast({ title: 'Account deleted', tone: 'success' });
            setDeleting(null);
          } catch (error) {
            toast({ title: 'Could not delete account', description: friendlyError(error), tone: 'error' });
          }
        }}
      />
    </div>
  );
}

function RuleRow({
  label,
  value,
  progress,
  tone,
  reached,
}: {
  label: string;
  value: string;
  progress: number | null;
  tone: 'green' | 'red' | 'amber';
  reached: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted">{label}</span>
        <span
          className={cn(
            'num',
            reached ? (tone === 'green' ? 'text-pos' : tone === 'red' ? 'text-neg' : 'text-warn') : 'text-ink'
          )}
        >
          {value}
        </span>
      </div>
      <Progress className="mt-1" value={(progress ?? 0) * 100} tone={tone} height={4} />
    </div>
  );
}
