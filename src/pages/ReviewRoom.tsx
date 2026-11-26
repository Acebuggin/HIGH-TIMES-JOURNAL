import * as React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Eye,
  Plus,
  ShieldQuestion,
} from 'lucide-react';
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
import { useToast } from '@/components/ui/toast';
import { AXIS_STYLE, ChartTip, GRID_STROKE } from '@/components/charts/ChartKit';
import { tradeToInput } from '@/lib/trade';
import { effectivePnl } from '@/shared/calc';
import { cn, formatDate, friendlyError, money, pct, signedMoney } from '@/lib/utils';
import type { Trade } from '@/shared/types';

export function ReviewRoom() {
  const {
    filteredTrades,
    trades,
    accounts,
    strategies,
    mistakeCategories,
    settings,
    saveTrade,
    saveMistakeCategory,
    openTradeDetail,
    filters,
  } = useJournal();
  const { toast } = useToast();
  const [reviewing, setReviewing] = React.useState<Trade | null>(null);
  const [mistakes, setMistakes] = React.useState<string[]>([]);
  const [lesson, setLesson] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [newCategory, setNewCategory] = React.useState('');

  const unreviewed = React.useMemo(
    () =>
      [...filteredTrades]
        .filter((trade) => !trade.reviewed)
        .sort((a, b) => {
          const aLoss = effectivePnl(a) < 0 ? 0 : 1;
          const bLoss = effectivePnl(b) < 0 ? 0 : 1;
          if (aLoss !== bLoss) return aLoss - bLoss;
          return new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime();
        }),
    [filteredTrades]
  );
  const losingUnreviewed = unreviewed.filter((trade) => effectivePnl(trade) < 0);
  const reviewedCount = filteredTrades.length - unreviewed.length;

  const mistakeStats = React.useMemo(() => {
    const rows = mistakeCategories
      .map((name) => {
        const list = filteredTrades.filter((trade) => trade.mistakes.includes(name));
        const net = list.reduce((sum, trade) => sum + effectivePnl(trade), 0);
        return { name, count: list.length, net };
      })
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count);
    return rows;
  }, [filteredTrades, mistakeCategories]);
  const maxCount = Math.max(...mistakeStats.map((row) => row.count), 1);

  const monthlyMistakes = React.useMemo(() => {
    const map = new Map<string, { month: string; mistakes: number; trades: number; net: number }>();
    for (const trade of filteredTrades) {
      const month = formatDate(trade.exitTime, settings.timezone, 'yyyy-MM');
      const bucket = map.get(month) ?? { month, mistakes: 0, trades: 0, net: 0 };
      bucket.trades += 1;
      bucket.mistakes += trade.mistakes.length;
      bucket.net += effectivePnl(trade);
      map.set(month, bucket);
    }
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }, [filteredTrades, settings.timezone]);

  const totalTagged = filteredTrades.reduce((sum, trade) => sum + trade.mistakes.length, 0);

  const openReview = (trade: Trade) => {
    setReviewing(trade);
    setMistakes(trade.mistakes);
    setLesson(trade.lessons);
  };

  const submitReview = async (markReviewed: boolean) => {
    if (!reviewing) return;
    setSaving(true);
    try {
      await saveTrade({
        ...tradeToInput(reviewing),
        id: reviewing.id,
        mistakes,
        lessons: lesson,
        reviewed: markReviewed,
      });
      toast({
        title: markReviewed ? 'Trade reviewed' : 'Review saved',
        description: 'Trader observations were stored with the trade.',
        tone: 'success',
      });
      setReviewing(null);
    } catch (error) {
      toast({ title: 'Could not save review', description: friendlyError(error), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (trades.length === 0) {
    return (
      <div className="page-enter">
        <PageHeader title="Review Room" subtitle="Turn losing trades into a repeatable process." />
        <Panel>
          <EmptyState
            icon={<ClipboardList className="h-4 w-4" />}
            title="Your review queue starts with a trade"
            description="Once you log trades, losing and unreviewed setups will appear here for a structured review."
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <PageHeader
        title="Review Room"
        subtitle="A focused queue for unreviewed trades, recorded mistakes and corrective actions."
        actions={
          <Badge tone="outline">
            {filters.accountId === 'all' ? 'All accounts' : accounts.find((account) => account.id === filters.accountId)?.name}
          </Badge>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Unreviewed', value: String(unreviewed.length), tone: unreviewed.length > 0 ? 'amber' : 'default', icon: <Eye className="h-3.5 w-3.5" /> },
          { label: 'Reviewed', value: String(reviewedCount), tone: 'default', icon: <CheckCheck className="h-3.5 w-3.5" /> },
          { label: 'Losing & unreviewed', value: String(losingUnreviewed.length), tone: losingUnreviewed.length > 0 ? 'red' : 'default', icon: <AlertTriangle className="h-3.5 w-3.5" /> },
          { label: 'Mistake tags logged', value: String(totalTagged), tone: 'default', icon: <ShieldQuestion className="h-3.5 w-3.5" /> },
        ].map((item) => (
          <Panel key={item.label} flat className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#71717A]">{item.label}</p>
              <p
                className={cn(
                  'num mt-1 text-[20px] font-semibold',
                  item.tone === 'amber' ? 'text-[#FBBF24]' : item.tone === 'red' ? 'text-[#f87171]' : 'text-[#F8FAFC]'
                )}
              >
                {item.value}
              </p>
            </div>
            <span className="text-[#4f647d]">{item.icon}</span>
          </Panel>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 2xl:grid-cols-12">
        <Panel className="2xl:col-span-7">
          <PanelHeader
            title="Review queue"
            subtitle="Losing trades first, then recent unreviewed activity"
            actions={<Badge tone={unreviewed.length ? 'amber' : 'green'}>{unreviewed.length ? `${unreviewed.length} waiting` : 'Clear'}</Badge>}
          />
          {unreviewed.length === 0 ? (
            <EmptyState
              icon={<CheckCheck className="h-4 w-4" />}
              title="Queue clear"
              description="Every trade in the current filter has been reviewed. Widen the range or account filter to check older activity."
            />
          ) : (
            <div className="scroll-thin max-h-[540px] overflow-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Exit</th>
                    <th>Instrument</th>
                    <th>Side</th>
                    <th className="text-right">Net P&L</th>
                    <th className="text-right">R</th>
                    <th>Mistakes</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {unreviewed.slice(0, 40).map((trade) => {
                    const pnl = effectivePnl(trade);
                    return (
                      <tr key={trade.id}>
                        <td className="num text-[10.5px] text-[#A1A1AA]">
                          {formatDate(trade.exitTime, settings.timezone, 'MMM d · h:mm a')}
                        </td>
                        <td className="font-mono text-[11px] text-[#F8FAFC]">{trade.symbol}</td>
                        <td className="capitalize text-[10.5px] text-[#A1A1AA]">{trade.direction}</td>
                        <td className={cn('num text-right font-medium', pnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                          {signedMoney(pnl, settings.currency)}
                        </td>
                        <td className="num text-right text-[#A1A1AA]">{trade.rMultiple == null ? '—' : `${trade.rMultiple}R`}</td>
                        <td>
                          {trade.mistakes.length ? (
                            <Badge tone="red">{trade.mistakes.length}</Badge>
                          ) : (
                            <span className="text-[10px] text-[#71717A]">—</span>
                          )}
                        </td>
                        <td className="text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openReview(trade)}
                          >
                            Review <ChevronRight className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {unreviewed.length > 40 ? (
            <p className="border-t border-line-soft px-4 py-2 text-[9.5px] text-[#71717A]">
              Showing the first 40 of {unreviewed.length} unreviewed trades. Use a narrower date range to focus.
            </p>
          ) : null}
        </Panel>

        <Panel className="2xl:col-span-5">
          <PanelHeader title="Mistake frequency" subtitle="Count and associated realized P&L" />
          {mistakeStats.length === 0 ? (
            <EmptyState
              icon={<ShieldQuestion className="h-4 w-4" />}
              title="No mistakes tagged"
              description="Tag mistakes when reviewing a trade. HTT treats these as your observations, not statistical proof."
            />
          ) : (
            <div className="space-y-2.5 px-4 py-4">
              {mistakeStats.map((row) => (
                <div key={row.name}>
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="truncate text-[#D4D4D8]">{row.name}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className={cn('num', row.net >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                        {signedMoney(row.net, settings.currency)}
                      </span>
                      <span className="num w-6 text-right text-[#A1A1AA]">{row.count}</span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-[#1B2029]">
                      <div
                        className="h-full rounded-full bg-[#F87171]"
                        style={{ width: `${Math.max(4, (row.count / maxCount) * 100)}%`, opacity: 0.75 }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div className="mt-1 rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-2.5 py-2 text-[9.5px] leading-relaxed text-[#71717A]">
                <AlertTriangle className="mr-1 inline h-3 w-3 text-[#f59e0b]" />
                Associated losses are observational. A tagged mistake does not prove causation, and samples may be
                too small to generalise.
              </div>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="xl:col-span-7">
          <PanelHeader title="Improvement over time" subtitle="Mistake tags per month · lower is better" />
          <div className="h-[220px] px-2 pb-2 pt-3">
            {monthlyMistakes.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[11px] text-[#71717A]">
                No monthly data in the current filter.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyMistakes} margin={{ top: 4, right: 16, left: 2, bottom: 0 }}>
                  <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                  <XAxis
                    dataKey="month"
                    {...AXIS_STYLE}
                    tickFormatter={(value: string) => formatDate(`${value}-15T12:00:00`, 'UTC', 'MMM')}
                    dy={5}
                  />
                  <YAxis {...AXIS_STYLE} width={30} allowDecimals={false} />
                  <Tooltip
                    content={<ChartTip formatter="number" labelFormatter={(label) => formatDate(`${label}-15T12:00:00`, 'UTC', 'MMMM yyyy')} />}
                    cursor={{ fill: 'rgba(59,130,246,0.06)' }}
                  />
                  <Bar dataKey="mistakes" name="Mistake tags" fill="#f59e0b" fillOpacity={0.65} radius={[3, 3, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="trades" name="Trades" fill="#334f77" fillOpacity={0.55} radius={[3, 3, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        <Panel className="xl:col-span-5">
          <PanelHeader title="Mistake categories" subtitle="Defaults plus your own" />
          <div className="flex flex-wrap gap-1.5 px-4 py-4">
            {mistakeCategories.map((name) => (
              <Badge key={name} tone="outline">
                {name}
                <span className="num text-[#647a93]">{filteredTrades.filter((trade) => trade.mistakes.includes(name)).length}</span>
              </Badge>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-line-soft px-4 py-3">
            <Input
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Add a custom mistake category"
              className="h-8 text-[11.5px]"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={!newCategory.trim()}
              onClick={async () => {
                try {
                  await saveMistakeCategory(newCategory);
                  toast({ title: 'Category added', tone: 'success' });
                  setNewCategory('');
                } catch (error) {
                  toast({ title: 'Could not add category', description: friendlyError(error), tone: 'error' });
                }
              }}
            >
              <Plus className="h-3 w-3" /> Add
            </Button>
          </div>
        </Panel>
      </div>

      <Dialog open={Boolean(reviewing)} onOpenChange={(open) => (!open ? setReviewing(null) : undefined)}>
        <DialogContent className="max-w-[720px]">
          <DialogHeader>
            <DialogTitle>Review {reviewing?.symbol} trade</DialogTitle>
            <DialogDescription>
              {reviewing
                ? `${formatDate(reviewing.exitTime, settings.timezone, 'MMM d, yyyy · h:mm a')} · ${
                    accounts.find((account) => account.id === reviewing.accountId)?.name ?? ''
                  } · ${strategies.find((strategy) => strategy.id === reviewing.strategyId)?.name ?? 'No strategy'}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {reviewing ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ['Net P&L', signedMoney(effectivePnl(reviewing), settings.currency)],
                    ['R multiple', reviewing.rMultiple == null ? '—' : `${reviewing.rMultiple}R`],
                    ['Entry', `${reviewing.entryPrice}`],
                    ['Exit', `${reviewing.exitPrice}`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-2.5 py-2">
                      <p className="text-[9px] uppercase tracking-[0.06em] text-[#71717A]">{label}</p>
                      <p className="num mt-0.5 text-[12px] text-[#F8FAFC]">{value}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="field-label">Recorded mistakes</label>
                  <div className="flex flex-wrap gap-1.5">
                    {mistakeCategories.map((name) => {
                      const active = mistakes.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() =>
                            setMistakes(active ? mistakes.filter((entry) => entry !== name) : [...mistakes, name])
                          }
                          className={cn(
                            'rounded-[6px] border px-2 py-1 text-[10.5px] transition-colors',
                            active
                              ? 'border-[#4A2229] bg-[#2A1416] text-[#F87171]'
                              : 'border-[#242C3A] bg-[#131722] text-[#A1A1AA] hover:border-[#3A4354]'
                          )}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="field-label">Lesson / corrective action</label>
                  <Textarea
                    rows={4}
                    value={lesson}
                    onChange={(event) => setLesson(event.target.value)}
                    placeholder="What exactly will you do differently next time?"
                  />
                </div>

                <div className="flex items-center justify-between rounded-[7px] border border-[#242C3A] bg-[#0E1118] px-3 py-2">
                  <div>
                    <p className="text-[11px] text-[#D4D4D8]">Full trade detail</p>
                    <p className="text-[9.5px] text-[#71717A]">Notes, screenshots and calculations</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const id = reviewing.id;
                      setReviewing(null);
                      openTradeDetail(id);
                    }}
                  >
                    Open <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              </>
            ) : null}
          </DialogBody>
          <DialogFooter className="justify-between">
            <Button variant="ghost" onClick={() => setReviewing(null)} disabled={saving}>
              Cancel
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => void submitReview(false)} loading={saving}>
                Save without closing review
              </Button>
              <Button variant="primary" onClick={() => void submitReview(true)} loading={saving}>
                <CheckCheck className="h-3.5 w-3.5" /> Save & mark reviewed
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
