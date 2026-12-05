'use client';

import * as React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Plus,
  LayoutGrid,
  ListOrdered,
  Wallet,
  FlaskConical,
  BookOpen,
  CalendarRange,
  FileText,
  Compass,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  ImagePlus,
  PenLine,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  X,
  Flame,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SpatialDepthCard,
  SpatialSegmentedControl,
} from '@/components/spatial/uiverse';
import {
  AccountBalance,
  type AccountBalancePoint,
  type AccountBalanceRange,
} from '@/components/spatial/bencho/account-balance';
import {
  SYNTHETIC_CALENDAR_DAYS,
  SYNTHETIC_EQUITY_CURVE,
  SYNTHETIC_PROP_ACCOUNT,
  SYNTHETIC_TRADES,
  type SyntheticTrade,
} from './spatial-lab-data';

type NavSection =
  | 'overview'
  | 'trades'
  | 'accounts'
  | 'backtest'
  | 'notebook'
  | 'digest'
  | 'docs';

type TimeframeKey = '7d' | '30d' | '90d' | 'ytd' | '12m' | 'all' | 'custom';

const TIMEFRAME_OPTIONS: { id: TimeframeKey; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'ytd', label: 'Year to date' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'all', label: 'All time' },
];

const TOUR_STEPS = [
  {
    title: 'Log a trade in ten seconds.',
    body: 'Instrument, side, result. Add notes and charts now or later — or never.',
  },
  {
    title: 'Trades.',
    body: 'Every entry in one table. Sort, filter, and open any trade to see what you wrote at the time.',
  },
  {
    title: 'Accounts.',
    body: 'Keep prop, funded and personal accounts in sync. Stats stay honest when they don’t mix.',
  },
  {
    title: 'The calendar.',
    body: 'Green days, red days, and the streaks behind them. Click a day to see the trades behind it.',
  },
];

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'trades', label: 'Trades', icon: <ListOrdered className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'accounts', label: 'Accounts', icon: <Wallet className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'backtest', label: 'Backtest journal', icon: <FlaskConical className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'notebook', label: 'Notebook', icon: <BookOpen className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'digest', label: 'Weekly digest', icon: <CalendarRange className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'docs', label: 'Docs', icon: <FileText className="h-4 w-4" strokeWidth={1.75} /> },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function formatCurrency(value: number, signed = false): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (signed) {
    return `${value >= 0 ? '+' : '-'}$${formatted}`;
  }
  return `${value < 0 ? '-' : ''}$${formatted}`;
}

function formatCompactPnl(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

function formatPrice(value: number): string {
  if (value < 10) return value.toFixed(4);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Monday-first month grid matching the reference video (Mon..Sun). */
function getMondayFirstMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const jsDay = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
  const offset = (jsDay + 6) % 7; // 0=Mon..6=Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export interface SpatialJournalOverviewProps {
  accentColor: string;
  customizerTrigger?: React.ReactNode;
  labSwitcher?: React.ReactNode;
}

export function SpatialJournalOverview({
  accentColor,
  customizerTrigger,
  labSwitcher,
}: SpatialJournalOverviewProps) {
  const rawReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduceMotion = mounted && Boolean(rawReducedMotion);

  const [activeNav, setActiveNav] = React.useState<NavSection>('overview');
  const [overviewTab, setOverviewTab] = React.useState<'performance' | 'calendar'>('performance');
  const [timeframe, setTimeframe] = React.useState<TimeframeKey>('all');
  const [timeframeOpen, setTimeframeOpen] = React.useState(false);
  const [customStart, setCustomStart] = React.useState('2026-11-01');
  const [customEnd, setCustomEnd] = React.useState('2026-12-05');

  const [tourOpen, setTourOpen] = React.useState(false);
  const [tourStep, setTourStep] = React.useState(0);

  const [goalDismissed, setGoalDismissed] = React.useState(false);
  const [goalText, setGoalText] = React.useState('Follow my trading rules on every trade');
  const [editingGoal, setEditingGoal] = React.useState(false);

  const [calendarMonth, setCalendarMonth] = React.useState<'2026-11' | '2026-12'>('2026-12');
  const [selectedDate, setSelectedDate] = React.useState<string>('2026-12-05');
  const [selectedTradeId, setSelectedTradeId] = React.useState<string>('sl-tr-13');
  const [balanceRange, setBalanceRange] = React.useState<AccountBalanceRange>('30D');
  const [balanceSeries, setBalanceSeries] = React.useState<AccountBalancePoint[]>(() =>
    SYNTHETIC_EQUITY_CURVE.map((pt) => ({ date: pt.date, balance: pt.equity })),
  );
  const [quickLogOpen, setQuickLogOpen] = React.useState(false);
  const [customTrades, setCustomTrades] = React.useState<SyntheticTrade[]>([]);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Quick log form state
  const [newSymbol, setNewSymbol] = React.useState<SyntheticTrade['symbol']>('MNQ');
  const [newSide, setNewSide] = React.useState<SyntheticTrade['direction']>('Long');
  const [newPnl, setNewPnl] = React.useState('285');
  const [newSetup, setNewSetup] = React.useState('NY Pullback');

  const timeframeRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!timeframeOpen) return;
    const onDown = (e: PointerEvent) => {
      if (timeframeRef.current && !timeframeRef.current.contains(e.target as Node)) {
        setTimeframeOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [timeframeOpen]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const allTrades = React.useMemo(
    () => [...SYNTHETIC_TRADES, ...customTrades],
    [customTrades],
  );

  const filteredTrades = React.useMemo(() => {
    if (timeframe === 'all' || timeframe === '90d' || timeframe === 'ytd' || timeframe === '12m') {
      return allTrades;
    }
    if (timeframe === '7d') {
      return allTrades.filter((t) => t.date >= '2026-11-29');
    }
    if (timeframe === '30d') {
      return allTrades.filter((t) => t.date >= '2026-11-05');
    }
    return allTrades.filter((t) => t.date >= customStart && t.date <= customEnd);
  }, [allTrades, timeframe, customStart, customEnd]);

  const kpis = React.useMemo(() => {
    const total = filteredTrades.length;
    const wins = filteredTrades.filter((t) => t.netPnl > 0);
    const losses = filteredTrades.filter((t) => t.netPnl < 0);
    const breakevens = filteredTrades.filter((t) => t.netPnl === 0);
    const netPnl = filteredTrades.reduce((acc, t) => acc + t.netPnl, 0);
    const grossWin = wins.reduce((acc, t) => acc + t.netPnl, 0);
    const grossLoss = Math.abs(losses.reduce((acc, t) => acc + t.netPnl, 0));
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0;
    const avgWin = wins.length > 0 ? grossWin / wins.length : 0;
    const avgLoss = losses.length > 0 ? grossLoss / losses.length : 0;
    const winLossRatio = avgLoss > 0 ? avgWin / avgLoss : 0;

    const dayMap = new Map<string, number>();
    for (const t of filteredTrades) {
      dayMap.set(t.date, (dayMap.get(t.date) ?? 0) + t.netPnl);
    }
    let greenDays = 0;
    let redDays = 0;
    for (const pnl of dayMap.values()) {
      if (pnl > 0) greenDays += 1;
      else if (pnl < 0) redDays += 1;
    }
    const dayWinRate =
      greenDays + redDays > 0 ? Math.round((greenDays / (greenDays + redDays)) * 100) : 0;

    return {
      total,
      days: dayMap.size,
      netPnl,
      wins: wins.length,
      losses: losses.length,
      breakevens: breakevens.length,
      winRate: total > 0 ? Math.round((wins.length / total) * 100) : 0,
      profitFactor,
      greenDays,
      redDays,
      dayWinRate,
      avgWin,
      avgLoss,
      winLossRatio,
    };
  }, [filteredTrades]);

  const calendarByDate = React.useMemo(() => {
    const map = new Map<string, (typeof SYNTHETIC_CALENDAR_DAYS)[number]>();
    for (const day of SYNTHETIC_CALENDAR_DAYS) {
      map.set(day.date, { ...day });
    }
    for (const t of customTrades) {
      const existing = map.get(t.date);
      if (existing) {
        existing.netPnl += t.netPnl;
        existing.tradeCount += 1;
        if (t.netPnl > 0) existing.wins += 1;
        else if (t.netPnl < 0) existing.losses += 1;
        existing.tradeIds.push(t.id);
      } else {
        map.set(t.date, {
          date: t.date,
          netPnl: t.netPnl,
          wins: t.netPnl > 0 ? 1 : 0,
          losses: t.netPnl < 0 ? 1 : 0,
          tradeCount: 1,
          tradeIds: [t.id],
        });
      }
    }
    return map;
  }, [customTrades]);

  const monthIndex = calendarMonth === '2026-11' ? 10 : 11;
  const monthLabel = calendarMonth === '2026-11' ? 'November 2026' : 'December 2026';
  const monthCells = React.useMemo(
    () => getMondayFirstMonthGrid(2026, monthIndex),
    [monthIndex],
  );

  const selectedDayTrades = React.useMemo(
    () => allTrades.filter((t) => t.date === selectedDate),
    [allTrades, selectedDate],
  );

  const handleRefreshBalance = React.useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    setBalanceSeries((prev) => {
      const last = prev[prev.length - 1];
      if (!last) return prev;
      return [...prev.slice(0, -1), { ...last, balance: last.balance + 25 }];
    });
  }, []);

  const handleLogQuickTrade = (e: React.FormEvent) => {
    e.preventDefault();
    const pnlNum = Number(newPnl) || 0;
    const created: SyntheticTrade = {
      id: `sl-custom-${Date.now()}`,
      symbol: newSymbol,
      assetClass: 'Futures',
      direction: newSide,
      qty: 2,
      entryPrice: 21040.0,
      exitPrice: pnlNum >= 0 ? 21054.25 : 21031.5,
      date: selectedDate,
      time: '10:15',
      netPnl: pnlNum,
      rMultiple: Number((pnlNum / 180).toFixed(2)),
      fees: 5.0,
      setup: newSetup || 'Discretionary',
      note: 'Logged via quick trade modal in spatial prototype.',
      account: SYNTHETIC_PROP_ACCOUNT.label,
    };
    setCustomTrades((prev) => [created, ...prev]);
    setSelectedTradeId(created.id);
    setQuickLogOpen(false);
    setToastMessage(`Logged ${created.symbol} ${created.direction} (${formatCurrency(created.netPnl, true)})`);
  };

  const activeTimeframeLabel =
    timeframe === 'custom'
      ? `${customStart.slice(5)} → ${customEnd.slice(5)}`
      : TIMEFRAME_OPTIONS.find((o) => o.id === timeframe)?.label ?? 'All time';

  return (
    <div className="flex min-h-screen flex-col">
      {/* Compact 44px Top Bar */}
      <header
        style={{ height: 'auto' }}
        className="sl-topbar sticky top-0 z-50 flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-1.5 md:h-11 md:flex-nowrap md:px-4 md:py-0"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full shadow-xs"
              style={{ backgroundColor: accentColor }}
            />
            <span className="text-[11.5px] font-semibold tracking-[0.06em] uppercase">
              HIGH TIMES TRADINGS
            </span>
          </div>
          {labSwitcher}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Show me around button */}
          <button
            type="button"
            onClick={() => {
              setTourStep(0);
              setTourOpen((v) => !v);
            }}
            className="hidden h-7 items-center gap-1.5 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10 sm:inline-flex"
          >
            <Compass className="h-3 w-3 opacity-75" />
            <span>Show me around</span>
          </button>

          {/* Timeframe Filter Dropdown */}
          <div ref={timeframeRef} className="relative">
            <button
              type="button"
              onClick={() => setTimeframeOpen((v) => !v)}
              aria-expanded={timeframeOpen}
              className="flex h-7 items-center gap-1.5 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10"
            >
              <CalendarIcon className="h-3 w-3 opacity-75" />
              <span>{activeTimeframeLabel}</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>

            <AnimatePresence>
              {timeframeOpen ? (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: reduceMotion ? 0 : 0.14 }}
                  className="sl-popover absolute top-9 right-0 z-50 w-64 rounded-2xl p-2 shadow-xl"
                >
                  <div className="space-y-0.5">
                    {TIMEFRAME_OPTIONS.map((opt) => {
                      const active = timeframe === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTimeframe(opt.id);
                            setTimeframeOpen(false);
                          }}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11.5px] transition',
                            active
                              ? 'bg-current/12 font-semibold'
                              : 'opacity-80 hover:bg-current/[0.06] hover:opacity-100',
                          )}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono text-[10px] opacity-60">
                            {opt.id === '7d' ? '2' : opt.id === '30d' ? '14' : allTrades.length} trades
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 border-t border-current/10 pt-2">
                    <div className="mb-1.5 text-[10px] font-semibold tracking-wider uppercase opacity-55">
                      Custom Range
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="rounded-lg border border-current/15 bg-current/[0.04] px-1.5 py-1 font-mono text-[10px]"
                      />
                      <input
                        type="date"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="rounded-lg border border-current/15 bg-current/[0.04] px-1.5 py-1 font-mono text-[10px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTimeframe('custom');
                        setTimeframeOpen(false);
                      }}
                      className="mt-2 w-full rounded-lg border border-current/15 bg-current/10 py-1 text-[11px] font-medium hover:bg-current/15"
                    >
                      Apply
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => setToastMessage('CSV importer ready — synthetic preview mode')}
            className="hidden h-7 items-center gap-1 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10 sm:inline-flex"
          >
            <Upload className="h-3 w-3 opacity-75" />
            <span>Import CSV</span>
          </button>

          {customizerTrigger}
        </div>
      </header>

      {/* Main Shell: Left Spatial Rail + Scrollable Journal Canvas */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)]">
        {/* Left Navigation Rail (from video) */}
        <aside className="sl-inspector z-20 flex flex-row items-center gap-2 overflow-x-auto border-b border-current/10 px-3 py-2.5 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-3.5">
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            style={{ backgroundColor: accentColor }}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
            <span>Log a trade</span>
          </button>

          <nav
            aria-label="Journal sections"
            className="flex flex-row gap-1 lg:mt-2 lg:flex-col"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12px] font-medium transition',
                    active
                      ? 'bg-current/12 font-semibold opacity-100'
                      : 'opacity-70 hover:bg-current/[0.06] hover:opacity-100',
                  )}
                >
                  <span className="opacity-80">{item.icon}</span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Account Summary Footer inside Left Rail */}
          <div className="mt-auto hidden rounded-xl border border-current/10 bg-current/[0.03] p-3 lg:block">
            <div className="text-[10px] font-semibold tracking-wider uppercase opacity-55">
              Active Account
            </div>
            <div className="mt-1 text-[12px] font-semibold">{SYNTHETIC_PROP_ACCOUNT.label}</div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums">
              {formatCurrency(SYNTHETIC_PROP_ACCOUNT.balance)}
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-current/10">
              <div
                className="h-full rounded-full"
                style={{ width: '95%', backgroundColor: accentColor }}
              />
            </div>
            <div className="mt-1 font-mono text-[10px] opacity-65">
              $2,840 / $3,000 target
            </div>
          </div>
        </aside>

        {/* Main Journal Canvas */}
        <main className="relative min-w-0 flex-1 p-4 sm:p-6">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-5">
            {/* Journal Title Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[20px] font-semibold tracking-tight">
                  {activeNav === 'overview'
                    ? 'Journal'
                    : NAV_ITEMS.find((n) => n.id === activeNav)?.label}
                </h1>
              </div>

              {activeNav === 'overview' ? (
                <SpatialSegmentedControl
                  ariaLabel="Journal view tab"
                  value={overviewTab}
                  onValueChange={(v) => setOverviewTab(v as 'performance' | 'calendar')}
                  options={[
                    { value: 'performance', label: 'Performance' },
                    { value: 'calendar', label: 'Calendar' },
                  ]}
                />
              ) : null}
            </div>

            {/* 4-Step Interactive Tour Popover ("Show me around") */}
            <AnimatePresence>
              {tourOpen ? (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  className="sl-popover rounded-2xl p-4 shadow-xl"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                        Guided Walkthrough · {tourStep + 1} / {TOUR_STEPS.length}
                      </div>
                      <h2 className="mt-1 text-[14px] font-semibold">
                        {TOUR_STEPS[tourStep]?.title}
                      </h2>
                      <p className="mt-1 text-[12px] opacity-75">
                        {TOUR_STEPS[tourStep]?.body}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTourOpen(false)}
                      aria-label="Close tour"
                      className="rounded-lg p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setTourOpen(false)}
                      className="text-[11px] font-medium opacity-65 hover:opacity-100"
                    >
                      Skip
                    </button>
                    <div className="flex items-center gap-2">
                      {tourStep > 0 ? (
                        <button
                          type="button"
                          onClick={() => setTourStep((s) => s - 1)}
                          className="rounded-lg border border-current/15 px-2.5 py-1 text-[11px] font-medium hover:bg-current/10"
                        >
                          Back
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          if (tourStep < TOUR_STEPS.length - 1) {
                            setTourStep((s) => s + 1);
                          } else {
                            setTourOpen(false);
                          }
                        }}
                        style={{ backgroundColor: accentColor }}
                        className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        {tourStep < TOUR_STEPS.length - 1 ? 'Next' : 'Done'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* YOUR GOALS Strip */}
            {!goalDismissed ? (
              <section className="sl-win-secondary rounded-2xl p-3.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                      Your Goals
                    </div>
                    {editingGoal ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setEditingGoal(false);
                        }}
                        className="mt-1 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={goalText}
                          onChange={(e) => setGoalText(e.target.value)}
                          className="w-full max-w-md rounded-lg border border-current/20 bg-current/[0.04] px-2.5 py-1 text-[12px] outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-current/15 bg-current/10 px-2.5 py-1 text-[11px] font-medium"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="mt-0.5 text-[12.5px]">
                        <span className="opacity-65">Suggested · </span>
                        <span className="font-semibold">Process · {goalText}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setToastMessage('Goal pinned to active session')}
                      style={{ backgroundColor: accentColor }}
                      className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoalDismissed(true)}
                      className="rounded-lg border border-current/12 px-2.5 py-1 text-[11px] font-medium opacity-75 hover:bg-current/10"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGoal((v) => !v)}
                      className="text-[11px] font-medium opacity-70 underline-offset-2 hover:underline hover:opacity-100"
                    >
                      Set your goals
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Trades Tab View */}
            {activeNav === 'trades' ? (
              <section className="sl-win-primary sl-win-active rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[14px] font-semibold">All Trades ({filteredTrades.length})</h2>
                  <button
                    type="button"
                    onClick={() => setQuickLogOpen(true)}
                    className="rounded-lg border border-current/15 px-2.5 py-1 text-[11px] font-medium hover:bg-current/10"
                  >
                    + Log trade
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="border-b border-current/10 text-[10.5px] uppercase opacity-55">
                      <tr>
                        <th className="py-2 pr-3">Trade</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Entry → Exit</th>
                        <th className="py-2 pr-3">Playbook</th>
                        <th className="py-2 pr-3 text-right">R</th>
                        <th className="py-2 text-right">Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-current/8">
                      {filteredTrades.map((t) => (
                        <tr key={t.id} className="hover:bg-current/[0.03]">
                          <td className="py-2 pr-3 font-mono font-semibold">
                            {t.symbol} · {t.direction}
                          </td>
                          <td className="py-2 pr-3 font-mono text-[11px] opacity-70">{t.date}</td>
                          <td className="py-2 pr-3 font-mono text-[11px] tabular-nums opacity-80">
                            {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
                          </td>
                          <td className="py-2 pr-3 text-[11.5px] opacity-80">{t.setup}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">
                            {t.rMultiple >= 0 ? '+' : ''}
                            {t.rMultiple.toFixed(2)}R
                          </td>
                          <td
                            className={cn(
                              'py-2 text-right font-mono font-semibold tabular-nums',
                              t.netPnl >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400',
                            )}
                          >
                            {formatCurrency(t.netPnl, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : activeNav !== 'overview' ? (
              <section className="sl-win-primary sl-win-active rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                      Spatial Module Preview
                    </div>
                    <h2 className="mt-1 text-[16px] font-semibold">
                      {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
                    </h2>
                    <p className="mt-1 max-w-xl text-[12.5px] opacity-75">
                      This section inherits your active Silver Glass / Personalize Studio tokens.
                      Return to Overview to inspect the full Journal dashboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveNav('overview')}
                    className="rounded-xl border border-current/15 bg-current/[0.06] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                  >
                    Back to Overview
                  </button>
                </div>
              </section>
            ) : (
              <>
                {/* Overview -> Performance vs Calendar */}
                {overviewTab === 'performance' ? (
                  <>
                    {/* Top Capture Row: Screenshot Drop-Zone + To-Do Sync Card */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      <div className="sl-win-secondary flex flex-col items-center justify-center rounded-2xl border border-dashed border-current/20 p-5 text-center lg:col-span-8">
                        <ImagePlus className="h-5 w-5 opacity-55" strokeWidth={1.75} />
                        <div className="mt-2 text-[13px] font-semibold">
                          Drop today&apos;s trade screenshots here
                        </div>
                        <div className="mt-0.5 text-[11.5px] opacity-65">
                          or paste with Ctrl+V. We read the fills, check them, then save them.
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setToastMessage('Screenshot upload ready')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Upload screenshot
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickLogOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                          >
                            <PenLine className="h-3.5 w-3.5" />
                            Log by hand
                          </button>
                          <button
                            type="button"
                            onClick={() => setToastMessage('CSV import ready')}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Import CSV
                          </button>
                        </div>
                      </div>

                      <div className="sl-win-secondary flex flex-col justify-between rounded-2xl p-4 lg:col-span-4">
                        <div>
                          <div className="text-[10px] font-semibold tracking-wider uppercase opacity-55">
                            To do
                          </div>
                          <div className="mt-2 text-[13px] font-semibold">
                            Import trades from Tradovate
                          </div>
                          <p className="mt-0.5 text-[11.5px] opacity-65">
                            Connect once and stop logging by hand
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3">
                          <span className="font-mono text-[10.5px] opacity-60">
                            {SYNTHETIC_PROP_ACCOUNT.firm}
                          </span>
                          <button
                            type="button"
                            onClick={() => setToastMessage('Broker sync connected (synthetic)')}
                            className="rounded-lg border border-current/15 bg-current/[0.06] px-3 py-1 text-[11.5px] font-medium hover:bg-current/12"
                          >
                            Connect
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 5 KPI Summary Cards */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      <SpatialDepthCard elevation="sm" className="p-3.5">
                        <div className="text-[11px] opacity-65">Net P&amp;L</div>
                        <div
                          className={cn(
                            'mt-1 font-mono text-[18px] font-semibold tracking-tight tabular-nums',
                            kpis.netPnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {formatCurrency(kpis.netPnl, true)}
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] opacity-60 tabular-nums">
                          {kpis.total} trades · {kpis.days} days
                        </div>
                      </SpatialDepthCard>

                      <SpatialDepthCard elevation="sm" className="p-3.5">
                        <div className="text-[11px] opacity-65">Win rate</div>
                        <div className="mt-1 font-mono text-[18px] font-semibold tracking-tight tabular-nums">
                          {kpis.winRate}%
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] opacity-60 tabular-nums">
                          {kpis.wins} wins · {kpis.losses} losses
                        </div>
                      </SpatialDepthCard>

                      <SpatialDepthCard elevation="sm" className="p-3.5">
                        <div className="text-[11px] opacity-65">Profit factor</div>
                        <div className="mt-1 font-mono text-[18px] font-semibold tracking-tight tabular-nums">
                          {kpis.profitFactor.toFixed(2)}
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] opacity-60 tabular-nums">
                          {kpis.breakevens} breakeven
                        </div>
                      </SpatialDepthCard>

                      <SpatialDepthCard elevation="sm" className="p-3.5">
                        <div className="text-[11px] opacity-65">Day win rate</div>
                        <div className="mt-1 font-mono text-[18px] font-semibold tracking-tight tabular-nums">
                          {kpis.dayWinRate}%
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] opacity-60 tabular-nums">
                          {kpis.greenDays} green · {kpis.redDays} red
                        </div>
                      </SpatialDepthCard>

                      <SpatialDepthCard elevation="sm" className="col-span-2 p-3.5 sm:col-span-1">
                        <div className="text-[11px] opacity-65">Avg win ÷ avg loss</div>
                        <div className="mt-1 font-mono text-[18px] font-semibold tracking-tight tabular-nums">
                          {kpis.winLossRatio.toFixed(2)}x
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] opacity-60 tabular-nums">
                          {formatCompactPnl(kpis.avgWin)} win · ${Math.round(kpis.avgLoss)} loss
                        </div>
                      </SpatialDepthCard>
                    </div>
                  </>
                ) : null}

                {/* Full-Width Calendar Section (shown in both Performance & Calendar tabs) */}
                <section className="sl-win-primary sl-win-active rounded-2xl p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-[14px] font-semibold">{monthLabel}</h2>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCalendarMonth('2026-12');
                            setSelectedDate('2026-12-05');
                          }}
                          className="rounded-md border border-current/12 px-2 py-0.5 text-[10.5px] font-medium hover:bg-current/10"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() => setCalendarMonth('2026-11')}
                          disabled={calendarMonth === '2026-11'}
                          className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 hover:bg-current/10 disabled:opacity-35"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() => setCalendarMonth('2026-12')}
                          disabled={calendarMonth === '2026-12'}
                          className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 hover:bg-current/10 disabled:opacity-35"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {overviewTab === 'performance' ? (
                      <button
                        type="button"
                        onClick={() => setOverviewTab('calendar')}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium opacity-75 hover:opacity-100"
                      >
                        <span>Full calendar</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {/* 7-Column Calendar Boxes with PnL, Total Trades, W / L / BE */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAYS.map((wd) => (
                      <div
                        key={wd}
                        className="pb-1 text-center text-[10.5px] font-medium opacity-55"
                      >
                        {wd}
                      </div>
                    ))}
                    {monthCells.map((day, idx) => {
                      if (day === null) {
                        return <div key={`empty-${idx}`} className="h-[68px]" />;
                      }
                      const dayStr = String(day).padStart(2, '0');
                      const dateStr = `${calendarMonth}-${dayStr}`;
                      const summary = calendarByDate.get(dateStr);
                      const isSelected = selectedDate === dateStr;
                      const isWin = summary && summary.netPnl > 0;
                      const isLoss = summary && summary.netPnl < 0;
                      const breakevens = summary
                        ? Math.max(0, summary.tradeCount - summary.wins - summary.losses)
                        : 0;

                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => setSelectedDate(dateStr)}
                          className={cn(
                            'group flex h-[68px] flex-col items-stretch justify-between rounded-xl border p-1.5 text-left transition',
                            isSelected
                              ? 'border-current/40 bg-current/[0.08] shadow-xs'
                              : summary
                                ? 'border-current/12 bg-current/[0.03] hover:border-current/25 hover:bg-current/[0.06]'
                                : 'border-current/6 bg-current/[0.015] hover:bg-current/[0.04]',
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              style={isSelected ? { backgroundColor: accentColor } : undefined}
                              className={cn(
                                'flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10.5px] tabular-nums',
                                isSelected ? 'font-semibold text-white' : 'opacity-75',
                              )}
                            >
                              {day}
                            </span>
                            {summary ? (
                              <span className="font-mono text-[9.5px] tabular-nums opacity-65">
                                {summary.tradeCount}T
                              </span>
                            ) : null}
                          </div>

                          <div
                            className={cn(
                              'truncate text-center font-mono text-[11px] font-semibold leading-none tabular-nums',
                              isWin
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isLoss
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'opacity-25',
                            )}
                          >
                            {summary ? formatCompactPnl(summary.netPnl) : '—'}
                          </div>

                          {summary ? (
                            <div className="flex items-center justify-center gap-1 font-mono text-[8.5px] leading-none tabular-nums opacity-80">
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {summary.wins}W
                              </span>
                              <span className="text-rose-600 dark:text-rose-400">
                                {summary.losses}L
                              </span>
                              <span className="opacity-70">{breakevens}B</span>
                            </div>
                          ) : (
                            <div className="h-[9px]" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Trades Strip */}
                  <div className="mt-4 border-t border-current/10 pt-3">
                    <div className="mb-2 flex items-center justify-between text-[12px]">
                      <span className="font-semibold">
                        {selectedDate} · {selectedDayTrades.length}{' '}
                        {selectedDayTrades.length === 1 ? 'trade' : 'trades'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuickLogOpen(true)}
                        className="text-[11px] font-medium opacity-75 hover:opacity-100"
                      >
                        + Add execution on {selectedDate.slice(5)}
                      </button>
                    </div>
                    {selectedDayTrades.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedDayTrades.map((t) => (
                          <div
                            key={t.id}
                            onClick={() => setSelectedTradeId(t.id)}
                            className={cn(
                              'flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11.5px] transition',
                              selectedTradeId === t.id
                                ? 'border-current/30 bg-current/[0.08]'
                                : 'border-current/10 bg-current/[0.02] hover:bg-current/[0.05]',
                            )}
                          >
                            <div>
                              <div className="font-mono font-semibold">
                                {t.symbol} · {t.direction} ({t.qty})
                              </div>
                              <div className="text-[10.5px] opacity-65">
                                {t.setup} · {t.time}
                              </div>
                            </div>
                            <div
                              className={cn(
                                'font-mono font-semibold tabular-nums',
                                t.netPnl >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400',
                              )}
                            >
                              {formatCurrency(t.netPnl, true)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11.5px] opacity-55">
                        No trades logged for this date.
                      </div>
                    )}
                  </div>
                </section>

                {/* Equity + Recent Trades + Rule Streak (Performance Tab) */}
                {overviewTab === 'performance' ? (
                  <>
                    <AccountBalance
                      series={balanceSeries}
                      onRefresh={handleRefreshBalance}
                      accountLabel="Equity"
                      range={balanceRange}
                      onRangeChange={setBalanceRange}
                    />

                    {/* Recent Trades Table */}
                    <section className="sl-win-secondary rounded-2xl p-4 sm:p-5">
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-[14px] font-semibold">Recent trades</h2>
                        <button
                          type="button"
                          onClick={() => setActiveNav('trades')}
                          className="text-[11.5px] font-medium opacity-75 hover:opacity-100"
                        >
                          View all →
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[12px]">
                          <thead className="border-b border-current/10 text-[10.5px] uppercase opacity-55">
                            <tr>
                              <th className="py-2 pr-3">Trade</th>
                              <th className="py-2 pr-3">Entry → exit</th>
                              <th className="py-2 pr-3">Playbook</th>
                              <th className="py-2 pr-3 text-right">R</th>
                              <th className="py-2 text-right">Net</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-current/8">
                            {filteredTrades.slice(-5).reverse().map((t) => (
                              <tr key={t.id} className="hover:bg-current/[0.03]">
                                <td className="py-2 pr-3 font-mono font-semibold">
                                  {t.symbol} · {t.direction}
                                </td>
                                <td className="py-2 pr-3 font-mono text-[11px] tabular-nums opacity-75">
                                  {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
                                </td>
                                <td className="py-2 pr-3 text-[11.5px] opacity-80">{t.setup}</td>
                                <td className="py-2 pr-3 text-right font-mono tabular-nums">
                                  {t.rMultiple >= 0 ? '+' : ''}
                                  {t.rMultiple.toFixed(2)}R
                                </td>
                                <td
                                  className={cn(
                                    'py-2 text-right font-mono font-semibold tabular-nums',
                                    t.netPnl >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400',
                                  )}
                                >
                                  {formatCurrency(t.netPnl, true)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>

                    {/* Streak & Rule Footer */}
                    <section className="sl-win-secondary flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-current/12 bg-current/[0.05]">
                          <Flame className="h-4 w-4 opacity-80" />
                        </div>
                        <div>
                          <div className="text-[13px] font-semibold">
                            Keep your discipline streak alive
                          </div>
                          <div className="text-[11.5px] opacity-65">
                            4 straight rule-compliant sessions · Zero max-daily-loss breaches.
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-current/15 px-3 py-1 font-mono text-[11px]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        Rule Streak: 4d
                      </span>
                    </section>
                  </>
                ) : null}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Quick Log Trade Modal */}
      <AnimatePresence>
        {quickLogOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
            <motion.form
              onSubmit={handleLogQuickTrade}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              className="sl-popover w-full max-w-md rounded-2xl p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-current/10 pb-3">
                <h2 className="text-[14px] font-semibold">Log a trade ({selectedDate})</h2>
                <button
                  type="button"
                  onClick={() => setQuickLogOpen(false)}
                  className="rounded-lg p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Instrument</span>
                  <select
                    value={newSymbol}
                    onChange={(e) => setNewSymbol(e.target.value as SyntheticTrade['symbol'])}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
                  >
                    <option value="MNQ">MNQ</option>
                    <option value="NQ">NQ</option>
                    <option value="ES">ES</option>
                    <option value="EURUSD">EURUSD</option>
                    <option value="BTCUSD">BTCUSD</option>
                  </select>
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Side</span>
                  <select
                    value={newSide}
                    onChange={(e) => setNewSide(e.target.value as SyntheticTrade['direction'])}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
                  >
                    <option value="Long">Long</option>
                    <option value="Short">Short</option>
                  </select>
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Net P&amp;L ($)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={newPnl}
                    onChange={(e) => setNewPnl(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Playbook / Setup</span>
                  <input
                    type="text"
                    value={newSetup}
                    onChange={(e) => setNewSetup(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
                  />
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuickLogOpen(false)}
                  className="rounded-xl border border-current/15 px-3.5 py-1.5 text-[12px] font-medium hover:bg-current/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor }}
                  className="rounded-xl px-4 py-1.5 text-[12px] font-semibold text-white"
                >
                  Save Trade
                </button>
              </div>
            </motion.form>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Subtle Toast */}
      <AnimatePresence>
        {toastMessage ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="sl-popover fixed right-5 bottom-5 z-50 rounded-xl px-3.5 py-2 text-[12px] font-medium shadow-lg"
          >
            {toastMessage}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
