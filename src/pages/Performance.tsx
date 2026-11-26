import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, ChevronRight, Info } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AXIS_STYLE, ChartTip, GRID_STROKE } from '@/components/charts/ChartKit';
import {
  breakdown,
  drawdownSeries,
  equityCurve,
  monthlySeries,
  summarize,
  tradingDayInTz,
  weekdayHourMatrix,
  type Dimension,
} from '@/shared/analytics';
import { effectivePnl } from '@/shared/calc';
import { cn, formatDate, formatTime, money, pct, signedMoney } from '@/lib/utils';
import type { Trade } from '@/shared/types';

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'symbol', label: 'Instrument' },
  { value: 'weekday', label: 'Weekday' },
  { value: 'hour', label: 'Hour' },
  { value: 'session', label: 'Session' },
  { value: 'strategy', label: 'Strategy' },
  { value: 'direction', label: 'Direction' },
  { value: 'duration', label: 'Duration' },
  { value: 'size', label: 'Size' },
  { value: 'grade', label: 'Grade' },
  { value: 'emotion', label: 'Emotion' },
  { value: 'setupQuality', label: 'Quality' },
  { value: 'rMultiple', label: 'R bucket' },
  { value: 'account', label: 'Account' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 17 }, (_, index) => index + 4);

export function Performance() {
  const {
    filteredTrades,
    trades,
    settings,
    accounts,
    strategies,
    instruments,
    openTradeDetail,
  } = useJournal();
  const [dimension, setDimension] = React.useState<Dimension>('symbol');
  const [drawer, setDrawer] = React.useState<{ title: string; trades: Trade[] } | null>(null);
  const [curveView, setCurveView] = React.useState<'equity' | 'drawdown'>('equity');

  const summary = React.useMemo(
    () => summarize(filteredTrades, settings.timezone, 0, settings.sessionEnd),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const lookups = React.useMemo(
    () => ({
      strategies: new Map(strategies.map((strategy) => [strategy.id, strategy.name])),
      accounts: new Map(
        accounts.map((account) => [
          account.id,
          `${account.firm ? `${account.firm} · ` : ''}${account.name}`,
        ])
      ),
    }),
    [accounts, strategies]
  );
  const rows = React.useMemo(
    () => breakdown(filteredTrades, dimension, settings.timezone, lookups, settings.sessionEnd),
    [filteredTrades, dimension, settings.timezone, lookups, settings.sessionEnd]
  );
  const chartData = rows.slice(0, 10).map((row) => ({ label: row.label, net: row.netPnl, count: row.count }));

  const equity = React.useMemo(() => equityCurve(filteredTrades), [filteredTrades]);
  const drawdown = React.useMemo(() => drawdownSeries(filteredTrades), [filteredTrades]);
  const curveData =
    curveView === 'equity'
      ? equity.map((point) => ({ t: formatDate(point.t, settings.timezone, 'MMM d'), value: point.equity }))
      : drawdown.map((point) => ({ t: formatDate(point.t, settings.timezone, 'MMM d'), value: point.drawdown }));

  const monthly = React.useMemo(
    () => monthlySeries(filteredTrades, settings.timezone, settings.sessionEnd).slice(-12),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const heat = React.useMemo(
    () => weekdayHourMatrix(filteredTrades, settings.timezone, settings.sessionEnd),
    [filteredTrades, settings.timezone, settings.sessionEnd]
  );
  const heatMap = React.useMemo(() => new Map(heat.map((cell) => [`${cell.weekday}-${cell.hour}`, cell])), [heat]);
  const heatMax = Math.max(...heat.map((cell) => Math.abs(cell.pnl)), 1);

  const filterTradesByDimension = (rowKey: string, label: string) => {
    const scoped = filteredTrades.filter((trade) => {
      switch (dimension) {
        case 'symbol':
          return trade.symbol === rowKey;
        case 'strategy':
          return (trade.strategyId ?? 'none') === rowKey;
        case 'direction':
          return trade.direction === rowKey;
        case 'session':
          return (trade.session || 'Unassigned') === rowKey;
        case 'grade':
          return (trade.grade || 'Ungraded') === rowKey;
        case 'emotion':
          return (trade.emotion || 'Unrecorded') === rowKey;
        case 'setupQuality':
          return (trade.setupQuality ? `${trade.setupQuality}/5` : 'Unrated') === rowKey;
        case 'account':
          return trade.accountId === rowKey;
        case 'weekday':
          return (
            formatDate(
              `${tradingDayInTz(trade.exitTime, settings.timezone, settings.sessionEnd)}T12:00:00Z`,
              'UTC',
              'EEE'
            ) === rowKey
          );
        case 'hour':
          return formatTime(trade.entryTime, settings.timezone, 'HH') === rowKey;
        case 'duration': {
          const mins = (new Date(trade.exitTime).getTime() - new Date(trade.entryTime).getTime()) / 60000;
          const bucket = mins < 5 ? '< 5 min' : mins < 15 ? '5–15 min' : mins < 60 ? '15–60 min' : mins < 240 ? '1–4 hours' : '4+ hours';
          return bucket === rowKey;
        }
        case 'size': {
          const q = trade.quantity;
          const bucket = q <= 1 ? '1 contract' : q <= 3 ? '2–3 contracts' : q <= 5 ? '4–5 contracts' : q <= 10 ? '6–10 contracts' : '10+ contracts';
          return bucket === rowKey;
        }
        case 'rMultiple': {
          const r = trade.rMultiple;
          const bucket = r == null ? 'No stop' : r < -1 ? '< -1R' : r < 0 ? '-1R to 0' : r < 1 ? '0 to 1R' : r < 2 ? '1R to 2R' : '2R+';
          return bucket === rowKey;
        }
        default:
          return true;
      }
    });
    setDrawer({ title: label, trades: scoped });
  };

  if (trades.length === 0) {
    return (
      <div className="page-enter">
        <PageHeader title="Performance Lab" subtitle="Find the conditions where your edge is real." />
        <Panel>
          <EmptyState
            title="Analytics unlock with your first trade"
            description="Log closed trades to compare instruments, sessions, strategies and timing. Every statistic respects sample size and shows its trade count."
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <PageHeader
        title="Performance Lab"
        subtitle="Realized performance across the current account and date filter. Ratios with small samples are marked."
        actions={
          <>
            <Badge tone="outline">{filteredTrades.length} trades in sample</Badge>
            <Badge tone="blue">{settings.timezone}</Badge>
          </>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Net P&L', value: signedMoney(summary.netPnl, settings.currency), tone: summary.netPnl >= 0 ? 'pos' : 'neg' },
          { label: 'Win rate', value: pct(summary.winRate, 1), tone: '' },
          { label: 'Profit factor', value: summary.profitFactor == null ? '—' : summary.profitFactor.toFixed(2), tone: '' },
          { label: 'Avg R', value: summary.avgR == null ? '—' : `${summary.avgR > 0 ? '+' : ''}${summary.avgR}R`, tone: summary.avgR != null && summary.avgR > 0 ? 'pos' : '' },
          { label: 'Max drawdown', value: money(summary.maxDrawdown), tone: 'neg' },
          { label: 'Expectancy', value: signedMoney(summary.expectancy, settings.currency), tone: summary.expectancy >= 0 ? 'pos' : 'neg' },
        ].map((item) => (
          <Panel key={item.label} flat className="px-3.5 py-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#71717A]">{item.label}</p>
            <p
              className={cn(
                'num mt-1 text-[16px] font-medium',
                item.tone === 'pos' ? 'text-[#72C784]' : item.tone === 'neg' ? 'text-[#f87171]' : 'text-[#F8FAFC]'
              )}
            >
              {item.value}
            </p>
          </Panel>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="xl:col-span-7">
          <PanelHeader
            title="Edge by condition"
            subtitle="Click a row to reveal the trades behind it"
            actions={
              <Badge tone="outline">
                {dimension === 'strategy' ? 'Strategy' : DIMENSIONS.find((entry) => entry.value === dimension)?.label}
              </Badge>
            }
          />
          <div className="px-2 pt-2">
            <Tabs value={dimension} onValueChange={(value) => setDimension(value as Dimension)}>
              <TabsList className="flex-wrap gap-y-0">
                {DIMENSIONS.map((entry) => (
                  <TabsTrigger key={entry.value} value={entry.value} className="px-2.5 text-[11px]">
                    {entry.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className="h-[220px] px-2 pb-1 pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 2, right: 34, left: 4, bottom: 0 }}>
                <CartesianGrid stroke={GRID_STROKE} horizontal={false} />
                <XAxis type="number" {...AXIS_STYLE} tickFormatter={(value: number) => money(value, { compact: true })} />
                <YAxis type="category" dataKey="label" {...AXIS_STYLE} width={116} />
                <Tooltip content={<ChartTip formatter="money" />} cursor={{ fill: 'rgba(59,130,246,0.06)' }} />
                <Bar dataKey="net" name="Net P&L" radius={[0, 3, 3, 0]} maxBarSize={16}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={entry.net >= 0 ? '#72C784' : '#F87171'} fillOpacity={0.82} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="scroll-thin max-h-[280px] overflow-auto border-t border-line-soft">
            <table className="data-table min-w-[560px]">
              <thead>
                <tr>
                  <th>Condition</th>
                  <th className="text-right">Sample</th>
                  <th className="text-right">Win rate</th>
                  <th className="text-right">Net P&L</th>
                  <th className="text-right">Avg</th>
                  <th className="text-right">PF</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.key}
                    className="cursor-pointer"
                    onClick={() => filterTradesByDimension(row.key, row.label)}
                  >
                    <td className="text-[#F8FAFC]">{row.label}</td>
                    <td className="text-right">
                      <span className="num text-[#A1A1AA]">{row.count}</span>
                      {row.count < 20 ? (
                        <span title="Small sample — treat this ratio as provisional">
                          <AlertCircle className="ml-1 inline h-3 w-3 text-[#f59e0b]" />
                        </span>
                      ) : null}
                    </td>
                    <td className="num text-right text-[#A1A1AA]">{pct(row.winRate, 1)}</td>
                    <td className={cn('num text-right font-medium', row.netPnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                      {signedMoney(row.netPnl, settings.currency)}
                    </td>
                    <td className={cn('num text-right', row.avgPnl >= 0 ? 'text-[#A1A1AA]' : 'text-[#f0a0a0]')}>
                      {signedMoney(row.avgPnl, settings.currency)}
                    </td>
                    <td className="num text-right text-[#A1A1AA]">{row.profitFactor == null ? '—' : row.profitFactor.toFixed(2)}</td>
                    <td className="text-right">
                      <ChevronRight className="inline h-3 w-3 text-[#71717A]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-3 xl:col-span-5">
          <Panel>
            <PanelHeader
              title="Equity & drawdown"
              subtitle="Realized, chronological by exit time"
              actions={
                <div className="flex rounded-[6px] border border-[#242C3A] p-0.5">
                  {(['equity', 'drawdown'] as const).map((view) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => setCurveView(view)}
                      className={cn(
                        'h-6 rounded-[4px] px-2 text-[10px] capitalize transition-colors',
                        curveView === view ? 'bg-[#16263d] text-[#F8FAFC]' : 'text-[#71717A] hover:text-ink'
                      )}
                    >
                      {view}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="h-[196px] px-2 pb-2 pt-3">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 4, right: 28, left: 2, bottom: 0 }}>
                  <defs>
                    <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={curveView === 'equity' ? '#3b82f6' : '#F87171'} stopOpacity={0.26} />
                      <stop offset="100%" stopColor={curveView === 'equity' ? '#3b82f6' : '#F87171'} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                  <XAxis dataKey="t" {...AXIS_STYLE} minTickGap={55} dy={5} />
                  <YAxis {...AXIS_STYLE} width={58} tickFormatter={(value: number) => money(value, { compact: true })} dx={-4} />
                  <Tooltip content={<ChartTip formatter="money" />} />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name={curveView === 'equity' ? 'Equity' : 'Drawdown'}
                    stroke={curveView === 'equity' ? '#3b82f6' : '#F87171'}
                    strokeWidth={1.8}
                    fill="url(#curveFill)"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Day × hour heatmap" subtitle={`Entry hour · ${settings.timezone} · net P&L`} />
            <div className="scroll-thin overflow-x-auto px-3 pb-3 pt-2">
              <div className="min-w-[620px]">
                <div className="mb-1 flex gap-[3px] pl-8">
                  {HOURS.map((hour) => (
                    <div key={hour} className="w-[30px] text-center text-[8px] text-[#71717A]">
                      {hour}
                    </div>
                  ))}
                </div>
                {WEEKDAYS.map((weekday) => (
                  <div key={weekday} className="mb-[3px] flex items-center gap-[3px]">
                    <div className="w-8 text-[9px] text-[#71717A]">{weekday}</div>
                    {HOURS.map((hour) => {
                      const cell = heatMap.get(`${weekday}-${hour}`);
                      const intensity = cell ? Math.min(1, Math.abs(cell.pnl) / heatMax) : 0;
                      return (
                        <button
                          key={hour}
                          type="button"
                          disabled={!cell}
                          onClick={() => {
                            if (!cell) return;
                            const matched = filteredTrades.filter((trade) => {
                              const day = formatDate(trade.exitTime, settings.timezone, 'EEE');
                              const entryHour = Number(formatTime(trade.entryTime, settings.timezone, 'HH'));
                              return day === weekday && entryHour === hour;
                            });
                            setDrawer({ title: `${weekday} ${hour}:00 — ${matched.length} trades`, trades: matched });
                          }}
                          className={cn(
                            'h-[25px] w-[30px] rounded-[3px] border border-transparent transition-colors',
                            cell ? 'cursor-pointer hover:border-[#4b6a92]' : 'cursor-default bg-[#0c1524]'
                          )}
                          style={
                            cell
                              ? {
                                  backgroundColor:
                                    cell.pnl >= 0
                                      ? `rgba(34,197,94,${0.12 + intensity * 0.62})`
                                      : `rgba(239,68,68,${0.12 + intensity * 0.62})`,
                                }
                              : undefined
                          }
                          title={cell ? `${weekday} ${hour}:00 · ${signedMoney(cell.pnl)} · ${cell.trades} trades` : 'No trades'}
                        >
                          {cell ? <span className="num text-[7.5px] text-white/80">{cell.trades}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                ))}
                <div className="mt-2 flex items-center gap-2 pl-8 text-[8.5px] text-[#71717A]">
                  <span>Loss</span>
                  <div className="flex gap-[2px]">
                    {[-0.55, -0.35, -0.15, 0.15, 0.35, 0.55].map((step) => (
                      <span
                        key={step}
                        className="h-2 w-4 rounded-[1px]"
                        style={{
                          backgroundColor:
                            step < 0 ? `rgba(239,68,68,${Math.abs(step) + 0.1})` : `rgba(34,197,94,${step + 0.1})`,
                        }}
                      />
                    ))}
                  </div>
                  <span>Profit</span>
                  <span className="ml-auto">Hours 04:00–20:59</span>
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <Panel className="xl:col-span-7">
          <PanelHeader title="Monthly results" subtitle="Last twelve months in sample" />
          <div className="scroll-thin max-h-[330px] overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Trades</th>
                  <th className="text-right">Win rate</th>
                  <th className="text-right">Net P&L</th>
                  <th className="text-right">Avg</th>
                  <th>Distribution</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((month) => (
                  <tr key={month.month}>
                    <td className="text-[#F8FAFC]">{formatDate(`${month.month}-15T12:00:00`, 'UTC', 'MMM yyyy')}</td>
                    <td className="num text-right text-[#A1A1AA]">{month.trades}</td>
                    <td className="num text-right text-[#A1A1AA]">{pct(month.trades ? month.wins / month.trades : null, 1)}</td>
                    <td className={cn('num text-right font-medium', month.pnl >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                      {signedMoney(month.pnl, settings.currency)}
                    </td>
                    <td className="num text-right text-[#A1A1AA]">{signedMoney(month.pnl / Math.max(1, month.trades), settings.currency)}</td>
                    <td>
                      <div className="h-[5px] w-[110px] overflow-hidden rounded-full bg-[#1B2029]">
                        <div
                          className={cn('h-full rounded-full', month.pnl >= 0 ? 'bg-[#72C784]' : 'bg-[#F87171]')}
                          style={{ width: `${Math.min(100, (Math.abs(month.pnl) / Math.max(...monthly.map((m) => Math.abs(m.pnl)), 1)) * 100)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="xl:col-span-5">
          <PanelHeader title="Sample integrity" subtitle="Read every ratio with its trade count" />
          <div className="space-y-3 px-4 py-4">
            <div className="flex items-start gap-2 rounded-[8px] border border-[#3d2f16] bg-[#231b0d] px-3 py-2.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
              <p className="text-[10.5px] leading-relaxed text-[#d6b878]">
                Conditions under 20 trades are flagged. HTT never labels a strategy reliable from a small sample,
                and undefined ratios are shown as a dash rather than zero.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">Total contracts</p>
                <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{summary.totalVolume}</p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">R-multiple sample</p>
                <p className="num mt-0.5 text-[13px] text-[#F8FAFC]">{summary.rSample}</p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">Avg winner</p>
                <p className="num mt-0.5 text-[13px] text-[#72C784]">{summary.avgWin == null ? '—' : money(summary.avgWin)}</p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">Avg loser</p>
                <p className="num mt-0.5 text-[13px] text-[#f87171]">{summary.avgLoss == null ? '—' : `-${money(summary.avgLoss)}`}</p>
              </div>
            </div>
            <div className="border-t border-line-soft pt-3">
              <p className="text-[9.5px] uppercase tracking-[0.07em] text-[#71717A]">Contracts by instrument</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {instruments
                  .filter((instrument) => filteredTrades.some((trade) => trade.symbol === instrument.symbol))
                  .map((instrument) => (
                    <Badge key={instrument.symbol} tone="outline">
                      <span className="font-mono">{instrument.symbol}</span>
                      <span className="num text-[#A1A1AA]">
                        {filteredTrades.filter((trade) => trade.symbol === instrument.symbol).length}
                      </span>
                    </Badge>
                  ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Dialog open={Boolean(drawer)} onOpenChange={(open) => (!open ? setDrawer(null) : undefined)}>
        <DialogContent className="max-w-[760px]">
          <DialogHeader>
            <DialogTitle>{drawer?.title}</DialogTitle>
            <DialogDescription>Underlying trades for this condition · click a row to open it</DialogDescription>
          </DialogHeader>
          <DialogBody className="p-0">
            <div className="scroll-thin max-h-[420px] overflow-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Exit</th>
                    <th>Instrument</th>
                    <th>Side</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Net P&L</th>
                    <th className="text-right">R</th>
                  </tr>
                </thead>
                <tbody>
                  {(drawer?.trades ?? []).map((trade) => (
                    <tr
                      key={trade.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setDrawer(null);
                        openTradeDetail(trade.id);
                      }}
                    >
                      <td className="num text-[10.5px] text-[#8da1b9]">{formatDate(trade.exitTime, settings.timezone, 'MMM d, yy · h:mm a')}</td>
                      <td className="font-mono text-[11px] text-[#F8FAFC]">{trade.symbol}</td>
                      <td className="capitalize text-[10.5px] text-[#A1A1AA]">{trade.direction}</td>
                      <td className="num text-right">{trade.quantity}</td>
                      <td className={cn('num text-right', effectivePnl(trade) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]')}>
                        {signedMoney(effectivePnl(trade), settings.currency)}
                      </td>
                      <td className="num text-right text-[#A1A1AA]">{trade.rMultiple == null ? '—' : `${trade.rMultiple}R`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}
