import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ChevronRight, Plus, TrendingUp, Upload } from 'lucide-react';
import { format } from 'date-fns';
import { useJournal } from '@/app/JournalProvider';
import { useRouter } from '@/app/router';
import { PageHeader, StatCard, Panel, PanelHeader, EmptyState, MiniStat } from '@/components/common/page';
import { Badge, DirectionBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WorkspaceTabs } from '@/components/layout/WorkspaceTabs';

import { AXIS_STYLE, ChartTip, GRID_STROKE } from '@/components/charts/ChartKit';
import {
  breakdown,
  calendarMonth,
  dailySeries,
  equityCurve,
  monthlySeries,
  summarize,
  todayInTz,
} from '@/shared/analytics';
import { effectivePnl, formatDuration } from '@/shared/calc';
import { cn, formatDate, money, number, pct, signedMoney } from '@/lib/utils';

export function CommandCenter() {
  const {
    filteredTrades,
    trades,
    accounts,
    strategies,
    reviews,
    settings,
    filters,
    clearFilters,
    openTradeForm,
    openTradeDetail,
  } = useJournal();
  const { navigate } = useRouter();

  const startingBalance =
    filters.accountId !== 'all'
      ? accounts.find((account) => account.id === filters.accountId)?.startingBalance ?? 0
      : accounts.reduce((sum, account) => sum + account.startingBalance, 0);

  const summary = React.useMemo(
    () => summarize(filteredTrades, settings.timezone, startingBalance, settings.sessionEnd),
    [filteredTrades, settings.timezone, startingBalance, settings.sessionEnd]
  );
  const equity = React.useMemo(() => equityCurve(filteredTrades), [filteredTrades]);
  const daily = React.useMemo(
    () => dailySeries(filteredTrades, settings.timezone, settings.sessionEnd).slice(-32),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const monthly = React.useMemo(
    () => monthlySeries(filteredTrades, settings.timezone, settings.sessionEnd).slice(-6),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const byInstrument = React.useMemo(
    () => breakdown(filteredTrades, 'symbol', settings.timezone, {}, settings.sessionEnd).slice(0, 5),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const recent = filteredTrades.slice(0, 6);

  const nowKey = todayInTz(settings.timezone, settings.sessionEnd);
  const [year, month] = nowKey.split('-').map(Number);
  const calendar = React.useMemo(
    () => calendarMonth(filteredTrades, year, month - 1, settings.timezone, reviews, settings.sessionEnd),
    [filteredTrades, year, month, settings.timezone, reviews, settings.sessionEnd]
  );
  const monthName = format(new Date(year, month - 1, 15), 'MMMM yyyy');

  const equityData = equity.map((point) => ({
    date: formatDate(point.t, settings.timezone, 'MMM d'),
    equity: point.equity,
    raw: point.t,
  }));

  const winLoss = [
    { name: 'Wins', value: summary.wins, color: '#72C784' },
    { name: 'Losses', value: summary.losses, color: '#F87171' },
    { name: 'Scratch', value: summary.breakeven, color: '#71717A' },
  ].filter((entry) => entry.value > 0);

  if (!accounts.length) {
    return (
      <div className="page-enter">
        <PageHeader title="Command Center" subtitle="Your edge, measured honestly." />
        <Panel>
          <EmptyState
            title="Connect your first prop firm account"
            description="Accounts anchor every trade, P&L calculation and rule tracker. Add a personal, evaluation, funded or simulated account to begin."
            action={<Button variant="primary" onClick={() => navigate('accounts')}>Connect an account</Button>}
          />
        </Panel>
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="page-enter">
        <PageHeader title="Command Center" subtitle="Your edge, measured honestly." />
        <Panel className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_260px_at_30%_0%,rgba(59,130,246,0.08),transparent_70%)]" />
          <div className="relative px-8 py-14">
            <div className="mx-auto max-w-[520px] text-center">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-[11px] border border-[#23344c] bg-[#131722]">
                <TrendingUp className="h-5 w-5 text-[#6f8db2]" />
              </div>
              <h2 className="text-[18px] font-semibold text-[#eef4fb]">Start your journal</h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A1A1AA]">
                Add a completed trade manually, or bring your history in from a futures platform CSV. Every
                dashboard metric is calculated from the trades you record — nothing is fabricated.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2">
                <Button variant="primary" onClick={() => openTradeForm(null)}>
                  <Plus className="h-3.5 w-3.5" /> Add trade
                </Button>
                <Button variant="secondary" onClick={() => navigate('import')}>
                  <Upload className="h-3.5 w-3.5" /> Import CSV
                </Button>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="page-enter space-y-4">
      <PageHeader
        title="Command Center"
        subtitle={
          <span>
            {filters.accountId === 'all' ? 'All accounts' : accounts.find((a) => a.id === filters.accountId)?.name} ·{' '}
            {summary.count} completed trade{summary.count === 1 ? '' : 's'} · {summary.tradingDays} trading day
            {summary.tradingDays === 1 ? '' : 's'}
          </span>
        }
        actions={
          <>
            <Badge tone={summary.netPnl >= 0 ? 'green' : 'red'} dot>
              {summary.netPnl >= 0 ? 'In profit' : 'In drawdown'}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => navigate('ledger')}>
              Open ledger <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      <WorkspaceTabs active="performance" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net P&L"
          value={signedMoney(summary.netPnl, settings.currency)}
          tone={summary.netPnl > 0 ? 'positive' : summary.netPnl < 0 ? 'negative' : 'default'}
          sub={
            <>
              <span>{signedMoney(summary.grossPnl, settings.currency)} gross</span>
              <span className="text-[#3A4354]">·</span>
              <span>{money(summary.fees, { currency: settings.currency })} fees</span>
            </>
          }
        />
        <StatCard
          label="Win rate"
          value={pct(summary.winRate, 1)}
          gauge={summary.winRate}
          sub={
            <>
              <span className="text-[#72C784]">{summary.wins}W</span>
              <span className="text-[#3A4354]">/</span>
              <span className="text-[#f87171]">{summary.losses}L</span>
              {summary.breakeven ? <span className="text-[#3A4354]">· {summary.breakeven} scratch</span> : null}
            </>
          }
        />
        <StatCard
          label="Profit factor"
          value={summary.profitFactor == null ? '—' : summary.profitFactor.toFixed(2)}
          tone={summary.profitFactor != null && summary.profitFactor >= 1 ? 'positive' : summary.profitFactor == null ? 'default' : 'negative'}
          sub={
            <>
              <span>{summary.avgWin == null ? '—' : money(summary.avgWin)} avg win</span>
              <span className="text-[#3A4354]">·</span>
              <span>{summary.avgLoss == null ? '—' : money(summary.avgLoss)} avg loss</span>
            </>
          }
        />
        <StatCard
          label="Max drawdown"
          value={money(summary.maxDrawdown, { currency: settings.currency })}
          tone={summary.maxDrawdown > 0 ? 'negative' : 'default'}
          sub={
            <>
              <span>{summary.maxDrawdownPct != null ? pct(summary.maxDrawdownPct, 1) : '—'} of peak equity</span>
              <span className="text-[#3A4354]">·</span>
              <span className="text-[#A1A1AA]">realized</span>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <PanelHeader
            title="Cumulative realized P&L"
            subtitle={`${equity.length} closed trades · equity curve`}
            actions={
              <span className="num text-[12px] font-medium" style={{ color: summary.netPnl >= 0 ? '#72C784' : '#f87171' }}>
                {signedMoney(summary.netPnl, settings.currency)}
              </span>
            }
          />
          <div className="h-[248px] px-2 pb-3 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={equityData} margin={{ top: 4, right: 18, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="date" {...AXIS_STYLE} minTickGap={48} dy={6} />
                <YAxis
                  {...AXIS_STYLE}
                  width={64}
                  tickFormatter={(value: number) => money(value, { compact: true })}
                  dx={-4}
                />
                <Tooltip
                  content={<ChartTip formatter="money" labelFormatter={(label) => String(label)} />}
                  cursor={{ stroke: '#2b3d57', strokeDasharray: '3 3' }}
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  name="Equity"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#equityFill)"
                  dot={false}
                  activeDot={{ r: 3.5, fill: '#60a5fa', stroke: '#131722', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader title="Session pulse" subtitle="What the numbers say right now" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-4 py-4">
            <MiniStat
              label="Current streak"
              value={
                summary.streak.type === 'none'
                  ? '—'
                  : (
                      <span className={summary.streak.type === 'win' ? 'text-[#72C784]' : 'text-[#f87171]'}>
                        {summary.streak.count} {summary.streak.type === 'win' ? (summary.streak.count === 1 ? 'win' : 'wins') : summary.streak.count === 1 ? 'loss' : 'losses'}
                      </span>
                    )
              }
            />
            <MiniStat label="Expectancy / trade" value={signedMoney(summary.expectancy, settings.currency)} tone={summary.expectancy >= 0 ? 'positive' : 'negative'} />
            <MiniStat
              label="Average R"
              value={summary.avgR == null ? '—' : `${summary.avgR > 0 ? '+' : ''}${summary.avgR}R`}
              tone={summary.avgR != null && summary.avgR > 0 ? 'positive' : 'negative'}
            />
            <MiniStat label="Avg hold" value={formatDuration(summary.avgHoldMs)} />
            <MiniStat
              label="Best day"
              value={
                summary.bestDay ? (
                  <span className="text-[#72C784]">{signedMoney(summary.bestDay.pnl, settings.currency)}</span>
                ) : (
                  '—'
                )
              }
            />
            <MiniStat
              label="Worst day"
              value={
                summary.worstDay ? (
                  <span className="text-[#f87171]">{signedMoney(summary.worstDay.pnl, settings.currency)}</span>
                ) : (
                  '—'
                )
              }
            />
          </div>
          <div className="mx-4 mb-4 rounded-[8px] border border-[#242C3A] bg-[#0E1118] px-3 py-2.5">
            <div className="flex items-center justify-between text-[10.5px] text-[#A1A1AA]">
              <span>R-multiple sample</span>
              <span className="num">{summary.rSample} trades</span>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[#71717A]">
              {summary.rSample < 20
                ? 'Small sample — treat risk-adjusted averages as provisional.'
                : 'Risk-adjusted averages are based on trades with a recorded stop.'}
            </p>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Daily P&L"
            subtitle="Last 32 sessions · net of fees"
            actions={<span className="num text-[10px] text-[#71717A]">avg {signedMoney(summary.avgDaily, settings.currency)}</span>}
          />
          <div className="h-[196px] px-2 pb-2 pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily} margin={{ top: 4, right: 14, left: 2, bottom: 0 }}>
                <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="date" {...AXIS_STYLE} tickFormatter={(value: string) => value.slice(5)} minTickGap={30} dy={5} />
                <YAxis {...AXIS_STYLE} width={56} tickFormatter={(value: number) => money(value, { compact: true })} dx={-4} />
                <Tooltip
                  content={<ChartTip formatter="money" labelFormatter={(label) => String(label)} />}
                  cursor={{ fill: 'rgba(59,130,246,0.06)' }}
                />
                <Bar dataKey="pnl" name="Net P&L" radius={[2, 2, 0, 0]} maxBarSize={22}>
                  {daily.map((entry) => (
                    <Cell key={entry.date} fill={entry.pnl >= 0 ? '#72C784' : '#F87171'} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-3">
          <PanelHeader title="Win / loss distribution" subtitle={`${summary.count} completed trades`} />
          <div className="relative h-[196px] px-2 pt-3">
            {winLoss.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={winLoss}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={2}
                      stroke="#131722"
                      strokeWidth={2}
                    >
                      {winLoss.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTip formatter="number" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-3">
                  <span className="num text-[19px] font-semibold text-[#F8FAFC]">{pct(summary.winRate, 1)}</span>
                  <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#71717A]">win rate</span>
                </div>
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-[11px] text-[#71717A]">No completed trades</div>
            )}
          </div>
          <div className="flex items-center justify-center gap-4 pb-4 pt-1">
            {winLoss.map((entry) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5 text-[10.5px] text-[#A1A1AA]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.name} <span className="num text-[#aebfd2]">{entry.value}</span>
              </span>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader title="Performance by instrument" subtitle="Net P&L · current filter" />
          <div className="space-y-3 px-4 py-4">
            {byInstrument.length === 0 ? (
              <p className="text-[11px] text-[#71717A]">No instrument data in this range.</p>
            ) : (
              byInstrument.map((row) => {
                const max = Math.max(...byInstrument.map((entry) => Math.abs(entry.netPnl)), 1);
                return (
                  <div key={row.key}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium text-[#c8d7e8]">
                        <span className="font-mono text-[10.5px] text-[#7e93ad]">{row.key}</span>
                        <span className="text-[9.5px] text-[#71717A]">{row.count} trades</span>
                      </span>
                      <span className={cn('num font-medium', row.netPnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                        {signedMoney(row.netPnl, settings.currency)}
                      </span>
                    </div>
                    <div className="h-[5px] overflow-hidden rounded-full bg-[#1B2029]">
                      <div
                        className={cn('h-full rounded-full', row.netPnl >= 0 ? 'bg-[#72C784]' : 'bg-[#F87171]')}
                        style={{ width: `${Math.max(4, (Math.abs(row.netPnl) / max) * 100)}%`, opacity: 0.8 }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="border-t border-line-soft px-4 py-2.5">
            <button
              onClick={() => navigate('performance')}
              className="flex w-full items-center justify-between text-[10.5px] text-[#A1A1AA] transition-colors hover:text-ink"
            >
              Full performance breakdown
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <PanelHeader
            title="Recent activity"
            subtitle="Latest completed trades"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('ledger')}>
                View all <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Exit</th>
                  <th>Instrument</th>
                  <th>Side</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Net P&L</th>
                  <th className="text-right">R</th>
                  <th>Strategy</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((trade) => {
                  const strategy = strategies.find((entry) => entry.id === trade.strategyId);
                  const value = effectivePnl(trade);
                  return (
                    <tr
                      key={trade.id}
                      className="cursor-pointer"
                      onClick={() => openTradeDetail(trade.id)}
                    >
                      <td className="text-[#91a5bd]">{formatDate(trade.exitTime, settings.timezone, 'MMM d · h:mm a')}</td>
                      <td className="font-mono text-[11.5px] font-medium text-[#F8FAFC]">{trade.symbol}</td>
                      <td><DirectionBadge direction={trade.direction} /></td>
                      <td className="num text-right">{trade.quantity}</td>
                      <td className={cn('num text-right font-medium', value >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                        {signedMoney(value, settings.currency)}
                      </td>
                      <td className="num text-right text-[#8fa3bb]">{trade.rMultiple == null ? '—' : `${trade.rMultiple}R`}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[#8da1b9]">{strategy?.name ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader
            title={monthName}
            subtitle="Calendar preview"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('calendar')}>
                Open <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            }
          />
          <MiniCalendar
            days={calendar}
            timezone={settings.timezone}
            sessionEnd={settings.sessionEnd}
            onSelect={(date) => navigate(`calendar/${date}`)}
          />
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Monthly performance" subtitle="Rolling six months · realized net P&L" />
        <div className="grid grid-cols-2 gap-px bg-[#1B2029] sm:grid-cols-3 xl:grid-cols-6">
          {monthly.length === 0 ? (
            <div className="col-span-full bg-[#131722] px-4 py-5 text-[11px] text-[#71717A]">No months in this range.</div>
          ) : (
            monthly.map((month) => (
              <div key={month.month} className="bg-[#131722] px-4 py-3.5">
                <p className="text-[9.5px] font-medium uppercase tracking-[0.07em] text-[#71717A]">
                  {formatDate(`${month.month}-15T12:00:00`, 'UTC', 'MMM yyyy')}
                </p>
                <p className={cn('num mt-1.5 text-[15px] font-medium', month.pnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                  {signedMoney(month.pnl, settings.currency)}
                </p>
                <p className="mt-0.5 text-[9.5px] text-[#71717A]">
                  {month.trades} trades · {pct(month.trades ? month.wins / month.trades : null, 0)} win
                </p>
              </div>
            ))
          )}
        </div>
      </Panel>

      {filteredTrades.length === 0 && trades.length > 0 ? (
        <Panel>
          <EmptyState
            title="No trades in this range"
            description="The current account or date filter hides every trade. Widen the range or clear the account filter."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Reset filters
              </Button>
            }
          />
        </Panel>
      ) : null}
    </div>
  );
}

function MiniCalendar({
  days,
  timezone,
  sessionEnd,
  onSelect,
}: {
  days: { date: string; netPnl: number; trades: number }[];
  timezone: string;
  sessionEnd: string;
  onSelect: (date: string) => void;
}) {
  const first = days[0]?.date;
  if (!first) return null;
  const [year, month] = first.split('-').map(Number);
  const leading = new Date(year, month - 1, 1).getDay();
  const monthName = format(new Date(year, month - 1, 1), 'MMMM yyyy');
  return (
    <div className="px-3 pb-3 pt-2">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-[10px] font-medium text-[#A1A1AA]">{monthName}</span>
        <span className="text-[9px] text-[#71717A]">Click a day to review</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
          <div key={`${day}-${index}`} className="pb-0.5 text-center text-[8.5px] font-medium text-[#71717A]">
            {day}
          </div>
        ))}
        {Array.from({ length: leading }).map((_, index) => (
          <div key={`blank-${index}`} />
        ))}
        {days.map((day) => {
          const isToday = day.date === todayInTz(timezone, sessionEnd);
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelect(day.date)}
              className={cn(
                'group relative flex h-[30px] flex-col items-center justify-center rounded-[4px] border text-[9px] transition-colors',
                day.trades > 0
                  ? day.netPnl > 0
                    ? 'border-[#1F3A2B] bg-[#11241B] text-[#72C784] hover:border-[#2a5a40]'
                    : 'border-[#2A1416] bg-[#2A1416] text-[#F87171] hover:border-[#4A2229]'
                  : 'border-transparent text-[#71717A] hover:border-[#3A4354] hover:bg-[#131722]',
                isToday && 'ring-1 ring-inset ring-[#3b82f6]/40'
              )}
              title={day.trades > 0 ? `${day.trades} trades` : 'No trades'}
            >
              <span className="num leading-none">{Number(day.date.slice(-2))}</span>
              {day.trades > 0 ? (
                <span className="num mt-0.5 text-[7px] leading-none opacity-85">
                  {Math.abs(day.netPnl) >= 1000 ? `${(day.netPnl / 1000).toFixed(1)}k` : Math.round(day.netPnl)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
