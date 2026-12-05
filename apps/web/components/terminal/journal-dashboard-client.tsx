'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Upload,
  ImagePlus,
  PenLine,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  X,
  Flame,
} from 'lucide-react';
import { cn, money } from '@/lib/utils';
import { useTheme } from '@/components/theme-provider';
import { saveDashboardDayJournalAction } from '@/app/(app)/actions';
import {
  SpatialDepthCard,
} from '@/components/spatial/uiverse';
import {
  AccountBalance,
  type AccountBalancePoint,
  type AccountBalanceRange,
} from '@/components/spatial/bencho/account-balance';

export interface DashboardTradeItem {
  id: string;
  symbol: string;
  direction: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  exitTimeIso: string;
  dateKey: string; // YYYY-MM-DD in user timezone
  netPnl: number;
  rMultiple: number | null;
  setupName: string | null;
  grade: string | null;
  reviewed: boolean;
}

export interface SpatialDashboardProps {
  greeting: string;
  displayName: string;
  currency: string;
  timezone: string;
  todayKey: string;
  trades: DashboardTradeItem[];
  accountsCount: number;
  strategiesCount: number;
  unreviewedCount: number;
  reviewsThisMonth: number;
  streakText: string;
  initialDayNotes?: Record<string, string>;
}

type TimeframeKey = '7d' | '30d' | '90d' | 'ytd' | 'all' | 'custom';

const TIMEFRAME_OPTIONS: { id: TimeframeKey; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'ytd', label: 'Year to date' },
  { id: 'all', label: 'All time' },
];

const TOUR_STEPS = [
  {
    title: 'Log a trade in ten seconds.',
    body: 'Instrument, side, result. Add notes and charts now or later — or use CSV import.',
  },
  {
    title: 'Trades.',
    body: 'Every entry in one table. Sort, filter, and open any trade to review execution details.',
  },
  {
    title: 'Accounts.',
    body: 'Keep prop, funded and personal accounts in sync. Stats stay honest when they don’t mix.',
  },
  {
    title: 'The calendar.',
    body: 'Green days, red days, and the streaks behind them. Click any day to inspect its trades.',
  },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const GOAL_STORAGE_KEY = 'htt.dashboard.goal.v1';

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

function shiftDateKey(dateKey: string, daysDelta: number): string {
  const ms = Date.parse(`${dateKey}T12:00:00Z`);
  if (!Number.isFinite(ms)) return dateKey;
  return new Date(ms + daysDelta * 86400000).toISOString().slice(0, 10);
}

function getMondayFirstMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const jsDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const offset = (jsDay + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function JournalDashboardClient({
  greeting,
  displayName,
  currency,
  todayKey,
  trades,
  accountsCount,
  unreviewedCount,
  reviewsThisMonth,
  streakText,
  initialDayNotes = {},
}: SpatialDashboardProps) {
  const router = useRouter();
  const { theme, personalization } = useTheme();
  const accentColor = personalization.accentColor;
  const modalBg = theme === 'midnight' ? '#0f172a' : '#ffffff';

  const rawReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduceMotion = mounted && Boolean(rawReducedMotion);

  const [timeframe, setTimeframe] = React.useState<TimeframeKey>('all');
  const [timeframeOpen, setTimeframeOpen] = React.useState(false);
  const [customStart, setCustomStart] = React.useState(() => shiftDateKey(todayKey, -30));
  const [customEnd, setCustomEnd] = React.useState(todayKey);

  const [tourOpen, setTourOpen] = React.useState(false);
  const [tourStep, setTourStep] = React.useState(0);

  const [goalDismissed, setGoalDismissed] = React.useState(false);
  const [goalText, setGoalText] = React.useState('Follow my trading rules on every trade');
  const [editingGoal, setEditingGoal] = React.useState(false);

  // Calendar month initialized to latest trade's month or todayKey's month
  const initialMonth = (trades[0]?.dateKey ?? todayKey).slice(0, 7);
  const [activeMonth, setActiveMonth] = React.useState<string>(initialMonth);
  const [selectedDate, setSelectedDate] = React.useState<string>(trades[0]?.dateKey ?? todayKey);
  const [dayModalDate, setDayModalDate] = React.useState<string | null>(null);
  const [dayNotes, setDayNotes] = React.useState<Record<string, string>>(initialDayNotes);
  const [savingDayNote, setSavingDayNote] = React.useState(false);
  const [uploadingDayImg, setUploadingDayImg] = React.useState(false);
  const [balanceRange, setBalanceRange] = React.useState<AccountBalanceRange>('30D');
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  const timeframeRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(GOAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { text?: string; dismissed?: boolean };
        if (parsed.text) setGoalText(parsed.text);
        if (typeof parsed.dismissed === 'boolean') setGoalDismissed(parsed.dismissed);
      }
    } catch {
      // ignore
    }
  }, []);

  const persistGoal = (text: string, dismissed: boolean) => {
    try {
      window.localStorage.setItem(GOAL_STORAGE_KEY, JSON.stringify({ text, dismissed }));
    } catch {
      // ignore
    }
  };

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

  const filteredTrades = React.useMemo(() => {
    if (timeframe === 'all') return trades;
    if (timeframe === '7d') {
      const cutoff = shiftDateKey(todayKey, -7);
      return trades.filter((t) => t.dateKey >= cutoff);
    }
    if (timeframe === '30d') {
      const cutoff = shiftDateKey(todayKey, -30);
      return trades.filter((t) => t.dateKey >= cutoff);
    }
    if (timeframe === '90d') {
      const cutoff = shiftDateKey(todayKey, -90);
      return trades.filter((t) => t.dateKey >= cutoff);
    }
    if (timeframe === 'ytd') {
      const yearStart = `${todayKey.slice(0, 4)}-01-01`;
      return trades.filter((t) => t.dateKey >= yearStart);
    }
    return trades.filter((t) => t.dateKey >= customStart && t.dateKey <= customEnd);
  }, [trades, timeframe, todayKey, customStart, customEnd]);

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
      dayMap.set(t.dateKey, (dayMap.get(t.dateKey) ?? 0) + t.netPnl);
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
    const map = new Map<
      string,
      { netPnl: number; wins: number; losses: number; breakevens: number; tradeCount: number }
    >();
    for (const t of filteredTrades) {
      const cur = map.get(t.dateKey) ?? {
        netPnl: 0,
        wins: 0,
        losses: 0,
        breakevens: 0,
        tradeCount: 0,
      };
      cur.netPnl += t.netPnl;
      cur.tradeCount += 1;
      if (t.netPnl > 0) cur.wins += 1;
      else if (t.netPnl < 0) cur.losses += 1;
      else cur.breakevens += 1;
      map.set(t.dateKey, cur);
    }
    return map;
  }, [filteredTrades]);

  const equitySeries = React.useMemo<AccountBalancePoint[]>(() => {
    const sorted = [...filteredTrades].sort((a, b) =>
      a.exitTimeIso.localeCompare(b.exitTimeIso),
    );
    const byDay = new Map<string, number>();
    for (const t of sorted) {
      byDay.set(t.dateKey, (byDay.get(t.dateKey) ?? 0) + t.netPnl);
    }
    let running = 0;
    const pts: AccountBalancePoint[] = [];
    for (const [date, dayPnl] of byDay.entries()) {
      running += dayPnl;
      pts.push({ date, balance: running });
    }
    return pts;
  }, [filteredTrades]);

  const [yearStr, monthStr] = activeMonth.split('-');
  const yearNum = Number(yearStr) || 2026;
  const monthIdx = Math.max(0, Math.min(11, (Number(monthStr) || 12) - 1));
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(yearNum, monthIdx, 1)));

  const monthCells = React.useMemo(
    () => getMondayFirstMonthGrid(yearNum, monthIdx),
    [yearNum, monthIdx],
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(yearNum, monthIdx + delta, 1));
    const nextY = d.getUTCFullYear();
    const nextM = String(d.getUTCMonth() + 1).padStart(2, '0');
    setActiveMonth(`${nextY}-${nextM}`);
  };

  const selectedDayTrades = React.useMemo(
    () => filteredTrades.filter((t) => t.dateKey === selectedDate),
    [filteredTrades, selectedDate],
  );

  const handleRefreshEquity = React.useCallback(async () => {
    router.refresh();
    await new Promise((resolve) => setTimeout(resolve, 350));
  }, [router]);

  const activeTimeframeLabel =
    timeframe === 'custom'
      ? `${customStart.slice(5)} → ${customEnd.slice(5)}`
      : TIMEFRAME_OPTIONS.find((o) => o.id === timeframe)?.label ?? 'All time';

  return (
    <div className="flex flex-col gap-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">
            {greeting}, {displayName}
          </h1>
          <p className="mt-0.5 text-[12px] text-[color:var(--color-muted)]">
            Journal overview · {kpis.total} closed trades across {accountsCount}{' '}
            {accountsCount === 1 ? 'account' : 'accounts'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTourStep(0);
              setTourOpen((v) => !v);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 text-[11.5px] font-medium text-[color:var(--color-ink)] backdrop-blur-md transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <Compass className="h-3.5 w-3.5 opacity-75" />
            <span>Show me around</span>
          </button>

          {/* Timeframe Filter Dropdown */}
          <div ref={timeframeRef} className="relative">
            <button
              type="button"
              onClick={() => setTimeframeOpen((v) => !v)}
              aria-expanded={timeframeOpen}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 text-[11.5px] font-medium text-[color:var(--color-ink)] backdrop-blur-md transition hover:bg-[color:var(--color-panel-hover)]"
            >
              <CalendarIcon className="h-3.5 w-3.5 opacity-75" />
              <span>{activeTimeframeLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>

            {/* Daily Session Tracker Modal (Trades + PostgreSQL Review + Screenshot Upload) */}
      <AnimatePresence>
        {dayModalDate ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
            <motion.div
              role="dialog"
              aria-label={`Daily journal for ${dayModalDate}`}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-current/15 p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-current/10 pb-3">
                <div>
                  <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                    Daily Session Tracker
                  </div>
                  <h2 className="mt-0.5 font-mono text-[16px] font-semibold">{dayModalDate}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/ledger?new=1"
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    + Log trade
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDayModalDate(null)}
                    aria-label="Close daily panel"
                    className="rounded-lg p-1 opacity-65 hover:bg-current/10 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                <div>
                  <div className="mb-2 text-[11.5px] font-semibold">
                    Trades ({filteredTrades.filter((t) => t.dateKey === dayModalDate).length})
                  </div>
                  {filteredTrades.filter((t) => t.dateKey === dayModalDate).length > 0 ? (
                    <div className="space-y-1.5">
                      {filteredTrades
                        .filter((t) => t.dateKey === dayModalDate)
                        .map((t) => (
                          <Link
                            key={t.id}
                            href={`/ledger?trade=${t.id}`}
                            className="flex items-center justify-between rounded-xl border border-current/10 bg-current/[0.03] px-3 py-2 text-[12px] hover:bg-current/[0.06]"
                          >
                            <div>
                              <div className="font-mono font-semibold">
                                {t.symbol} · {t.direction} ({t.quantity})
                              </div>
                              <div className="text-[10.5px] opacity-65">
                                {t.setupName ?? 'Discretionary'} ·{' '}
                                {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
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
                              {money(t.netPnl, currency, true)}
                            </div>
                          </Link>
                        ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-current/15 p-3 text-[11.5px] opacity-65">
                      No trades logged on {dayModalDate}.
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="live-day-journal-note"
                      className="text-[11.5px] font-semibold"
                    >
                      Daily Journal &amp; Reflections
                    </label>
                    <button
                      type="button"
                      disabled={savingDayNote}
                      onClick={async () => {
                        setSavingDayNote(true);
                        try {
                          const fd = new FormData();
                          fd.set('date', dayModalDate);
                          fd.set('notes', dayNotes[dayModalDate] ?? '');
                          await saveDashboardDayJournalAction(fd);
                          setToastMessage(`Saved daily journal for ${dayModalDate}`);
                        } finally {
                          setSavingDayNote(false);
                        }
                      }}
                      style={{ backgroundColor: accentColor }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {savingDayNote ? 'Saving...' : 'Save Journal'}
                    </button>
                  </div>
                  <textarea
                    id="live-day-journal-note"
                    rows={4}
                    value={dayNotes[dayModalDate] ?? ''}
                    onChange={(e) =>
                      setDayNotes((prev) => ({ ...prev, [dayModalDate]: e.target.value }))
                    }
                    placeholder="Write your execution reflection, emotional notes, and lessons for this day..."
                    className="w-full resize-none rounded-xl border border-current/15 bg-current/[0.03] p-3 text-[12px] leading-relaxed outline-none focus:border-current/35"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold">Chart Screenshots</span>
                    {filteredTrades.some((t) => t.dateKey === dayModalDate) ? (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.04] px-2.5 py-1 text-[11px] font-medium hover:bg-current/10">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{uploadingDayImg ? 'Uploading...' : 'Attach to Trade'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingDayImg}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            const targetTrade = filteredTrades.find(
                              (t) => t.dateKey === dayModalDate,
                            );
                            if (!file || !targetTrade) return;
                            setUploadingDayImg(true);
                            try {
                              const fd = new FormData();
                              fd.set('tradeId', targetTrade.id);
                              fd.set('category', 'review');
                              fd.set('file', file);
                              const res = await fetch('/api/uploads', { method: 'POST', body: fd });
                              if (res.ok) {
                                setToastMessage(`Uploaded screenshot to ${targetTrade.symbol}`);
                                router.refresh();
                              } else {
                                setToastMessage('Upload failed — check file size or permissions');
                              }
                            } finally {
                              setUploadingDayImg(false);
                              e.target.value = '';
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                    ) : (
                      <Link href="/vault" className="text-[11px] underline opacity-75">
                        Open Vault
                      </Link>
                    )}
                  </div>
                  <p className="text-[11px] opacity-65">
                    Screenshots attached here are encrypted and stored in your private{' '}
                    <Link href="/vault" className="underline">
                      Trade Vault
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
              {timeframeOpen ? (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: reduceMotion ? 0 : 0.14 }}
                  className="sl-popover absolute top-10 right-0 z-50 w-64 rounded-2xl border border-[color:var(--color-line)] p-2 shadow-xl"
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

          <Link
            href="/import"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 text-[11.5px] font-medium text-[color:var(--color-ink)] backdrop-blur-md transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <Upload className="h-3.5 w-3.5 opacity-75" />
            <span>Import CSV</span>
          </Link>
        </div>
      </div>

      {/* 4-Step Interactive Walkthrough */}
      {/* Daily Session Tracker Modal (Trades + PostgreSQL Review + Screenshot Upload) */}
      <AnimatePresence>
        {dayModalDate ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
            <motion.div
              role="dialog"
              aria-label={`Daily journal for ${dayModalDate}`}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-current/15 p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-current/10 pb-3">
                <div>
                  <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                    Daily Session Tracker
                  </div>
                  <h2 className="mt-0.5 font-mono text-[16px] font-semibold">{dayModalDate}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/ledger?new=1"
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    + Log trade
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDayModalDate(null)}
                    aria-label="Close daily panel"
                    className="rounded-lg p-1 opacity-65 hover:bg-current/10 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                <div>
                  <div className="mb-2 text-[11.5px] font-semibold">
                    Trades ({filteredTrades.filter((t) => t.dateKey === dayModalDate).length})
                  </div>
                  {filteredTrades.filter((t) => t.dateKey === dayModalDate).length > 0 ? (
                    <div className="space-y-1.5">
                      {filteredTrades
                        .filter((t) => t.dateKey === dayModalDate)
                        .map((t) => (
                          <Link
                            key={t.id}
                            href={`/ledger?trade=${t.id}`}
                            className="flex items-center justify-between rounded-xl border border-current/10 bg-current/[0.03] px-3 py-2 text-[12px] hover:bg-current/[0.06]"
                          >
                            <div>
                              <div className="font-mono font-semibold">
                                {t.symbol} · {t.direction} ({t.quantity})
                              </div>
                              <div className="text-[10.5px] opacity-65">
                                {t.setupName ?? 'Discretionary'} ·{' '}
                                {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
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
                              {money(t.netPnl, currency, true)}
                            </div>
                          </Link>
                        ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-current/15 p-3 text-[11.5px] opacity-65">
                      No trades logged on {dayModalDate}.
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="live-day-journal-note"
                      className="text-[11.5px] font-semibold"
                    >
                      Daily Journal &amp; Reflections
                    </label>
                    <button
                      type="button"
                      disabled={savingDayNote}
                      onClick={async () => {
                        setSavingDayNote(true);
                        try {
                          const fd = new FormData();
                          fd.set('date', dayModalDate);
                          fd.set('notes', dayNotes[dayModalDate] ?? '');
                          await saveDashboardDayJournalAction(fd);
                          setToastMessage(`Saved daily journal for ${dayModalDate}`);
                        } finally {
                          setSavingDayNote(false);
                        }
                      }}
                      style={{ backgroundColor: accentColor }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {savingDayNote ? 'Saving...' : 'Save Journal'}
                    </button>
                  </div>
                  <textarea
                    id="live-day-journal-note"
                    rows={4}
                    value={dayNotes[dayModalDate] ?? ''}
                    onChange={(e) =>
                      setDayNotes((prev) => ({ ...prev, [dayModalDate]: e.target.value }))
                    }
                    placeholder="Write your execution reflection, emotional notes, and lessons for this day..."
                    className="w-full resize-none rounded-xl border border-current/15 bg-current/[0.03] p-3 text-[12px] leading-relaxed outline-none focus:border-current/35"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold">Chart Screenshots</span>
                    {filteredTrades.some((t) => t.dateKey === dayModalDate) ? (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.04] px-2.5 py-1 text-[11px] font-medium hover:bg-current/10">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{uploadingDayImg ? 'Uploading...' : 'Attach to Trade'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingDayImg}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            const targetTrade = filteredTrades.find(
                              (t) => t.dateKey === dayModalDate,
                            );
                            if (!file || !targetTrade) return;
                            setUploadingDayImg(true);
                            try {
                              const fd = new FormData();
                              fd.set('tradeId', targetTrade.id);
                              fd.set('category', 'review');
                              fd.set('file', file);
                              const res = await fetch('/api/uploads', { method: 'POST', body: fd });
                              if (res.ok) {
                                setToastMessage(`Uploaded screenshot to ${targetTrade.symbol}`);
                                router.refresh();
                              } else {
                                setToastMessage('Upload failed — check file size or permissions');
                              }
                            } finally {
                              setUploadingDayImg(false);
                              e.target.value = '';
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                    ) : (
                      <Link href="/vault" className="text-[11px] underline opacity-75">
                        Open Vault
                      </Link>
                    )}
                  </div>
                  <p className="text-[11px] opacity-65">
                    Screenshots attached here are encrypted and stored in your private{' '}
                    <Link href="/vault" className="underline">
                      Trade Vault
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {tourOpen ? (
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            className="sl-popover rounded-2xl border border-[color:var(--color-line)] p-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                  Guided Walkthrough · {tourStep + 1} / {TOUR_STEPS.length}
                </div>
                <h2 className="mt-1 text-[14px] font-semibold">{TOUR_STEPS[tourStep]?.title}</h2>
                <p className="mt-1 text-[12px] opacity-75">{TOUR_STEPS[tourStep]?.body}</p>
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
                    if (tourStep < TOUR_STEPS.length - 1) setTourStep((s) => s + 1);
                    else setTourOpen(false);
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
                    persistGoal(goalText, false);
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
                  <span className="opacity-65">Active · </span>
                  <span className="font-semibold">Process · {goalText}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  persistGoal(goalText, false);
                  setToastMessage('Goal pinned to active session');
                }}
                style={{ backgroundColor: accentColor }}
                className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setGoalDismissed(true);
                  persistGoal(goalText, true);
                }}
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

      {/* Top Capture Row + 5 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="sl-win-secondary flex flex-col items-center justify-center rounded-2xl border border-dashed border-current/20 p-5 text-center lg:col-span-8">
              <ImagePlus className="h-5 w-5 opacity-55" strokeWidth={1.75} />
              <div className="mt-2 text-[13px] font-semibold">
                Drop today&apos;s trade screenshots here
              </div>
              <div className="mt-0.5 text-[11.5px] opacity-65">
                Upload chart captures to the Vault, log fills by hand, or import broker CSVs.
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <Link
                  href="/vault"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload screenshot
                </Link>
                <Link
                  href="/ledger?new=1"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Log by hand
                </Link>
                <Link
                  href="/import"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.05] px-3 py-1.5 text-[11.5px] font-medium hover:bg-current/10"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Import CSV
                </Link>
              </div>
            </div>

            <div className="sl-win-secondary flex flex-col justify-between rounded-2xl p-4 lg:col-span-4">
              <div>
                <div className="text-[10px] font-semibold tracking-wider uppercase opacity-55">
                  To do
                </div>
                <div className="mt-2 text-[13px] font-semibold">
                  {unreviewedCount > 0
                    ? `${unreviewedCount} unreviewed ${unreviewedCount === 1 ? 'trade' : 'trades'} waiting`
                    : 'All logged trades reviewed'}
                </div>
                <p className="mt-0.5 text-[11.5px] opacity-65">
                  {reviewsThisMonth} daily {reviewsThisMonth === 1 ? 'review' : 'reviews'} logged
                  this month
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3">
                <Link
                  href="/accounts"
                  className="font-mono text-[10.5px] opacity-65 hover:underline"
                >
                  {accountsCount} {accountsCount === 1 ? 'account' : 'accounts'}
                </Link>
                <Link
                  href="/review"
                  className="rounded-lg border border-current/15 bg-current/[0.06] px-3 py-1 text-[11.5px] font-medium hover:bg-current/12"
                >
                  Review room
                </Link>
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
                {money(kpis.netPnl, currency, true)}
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

      {/* Full-Width Calendar Section (PnL, Total Trades, W/L/BE) */}
      <section className="sl-win-primary sl-win-active rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveMonth(todayKey.slice(0, 7));
                  setSelectedDate(todayKey);
                }}
                className="rounded-md border border-current/12 px-2 py-0.5 text-[10.5px] font-medium hover:bg-current/10"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 hover:bg-current/10"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 hover:bg-current/10"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <Link
            href="/calendar"
            className="inline-flex items-center gap-1 text-[11.5px] font-medium opacity-75 hover:opacity-100"
          >
            <span>Full calendar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="pb-1 text-center text-[10.5px] font-medium opacity-55">
              {wd}
            </div>
          ))}
          {monthCells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-[68px]" />;
            }
            const dayStr = String(day).padStart(2, '0');
            const dateStr = `${activeMonth}-${dayStr}`;
            const summary = calendarByDate.get(dateStr);
            const isSelected = selectedDate === dateStr;
            const isWin = summary && summary.netPnl > 0;
            const isLoss = summary && summary.netPnl < 0;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  setSelectedDate(dateStr);
                  setDayModalDate(dateStr);
                }}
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
                    <span className="text-rose-600 dark:text-rose-400">{summary.losses}L</span>
                    <span className="opacity-70">{summary.breakevens}B</span>
                  </div>
                ) : (
                  <div className="h-[9px]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Day Trades */}
        <div className="mt-4 border-t border-current/10 pt-3">
          <div className="mb-2 flex items-center justify-between text-[12px]">
            <span className="font-semibold">
              {selectedDate} · {selectedDayTrades.length}{' '}
              {selectedDayTrades.length === 1 ? 'trade' : 'trades'}
            </span>
            <Link
              href="/ledger?new=1"
              className="text-[11px] font-medium opacity-75 hover:opacity-100"
            >
              + Log trade
            </Link>
          </div>
          {selectedDayTrades.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {selectedDayTrades.map((t) => (
                <Link
                  key={t.id}
                  href={`/ledger?trade=${t.id}`}
                  className="flex items-center justify-between rounded-xl border border-current/10 bg-current/[0.02] px-3 py-2 text-[11.5px] transition hover:bg-current/[0.06]"
                >
                  <div>
                    <div className="font-mono font-semibold">
                      {t.symbol} · {t.direction} ({t.quantity})
                    </div>
                    <div className="text-[10.5px] opacity-65">
                      {t.setupName ?? 'Discretionary'} · {t.grade ?? 'Ungraded'}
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
                    {money(t.netPnl, currency, true)}
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-[11.5px] opacity-55">
              No trades logged for {selectedDate}.
            </div>
          )}
        </div>
      </section>

      {/* Equity Curve + Recent Trades + Discipline Streak */}
      <AccountBalance
            series={equitySeries}
            onRefresh={handleRefreshEquity}
            currency={currency}
            accountLabel="Equity"
            range={balanceRange}
            onRangeChange={setBalanceRange}
          />

          <section className="sl-win-secondary rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">Recent trades</h2>
              <Link
                href="/ledger"
                className="text-[11.5px] font-medium opacity-75 hover:opacity-100"
              >
                Full ledger →
              </Link>
            </div>
            {filteredTrades.length === 0 ? (
              <div className="py-6 text-center text-[12px] opacity-65">
                No closed trades in this timeframe yet.{' '}
                <Link href="/ledger?new=1" className="underline">
                  Log your first trade
                </Link>
                .
              </div>
            ) : (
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
                    {filteredTrades.slice(0, 8).map((t) => (
                      <tr key={t.id} className="hover:bg-current/[0.03]">
                        <td className="py-2 pr-3 font-mono font-semibold">
                          <Link href={`/ledger?trade=${t.id}`} className="hover:underline">
                            {t.symbol} · {t.direction}
                          </Link>
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] tabular-nums opacity-75">
                          {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
                        </td>
                        <td className="py-2 pr-3 text-[11.5px] opacity-80">
                          {t.setupName ?? 'Discretionary'}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">
                          {t.rMultiple != null
                            ? `${t.rMultiple >= 0 ? '+' : ''}${t.rMultiple.toFixed(2)}R`
                            : '—'}
                        </td>
                        <td
                          className={cn(
                            'py-2 text-right font-mono font-semibold tabular-nums',
                            t.netPnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {money(t.netPnl, currency, true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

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
                  Current streak: {streakText} · {reviewsThisMonth} monthly{' '}
                  {reviewsThisMonth === 1 ? 'review' : 'reviews'} logged.
                </div>
              </div>
            </div>
            <Link
              href="/review"
              className="inline-flex items-center gap-1.5 rounded-full border border-current/15 px-3 py-1 font-mono text-[11px] hover:bg-current/10"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Open Review Room
            </Link>
          </section>

      {/* Daily Session Tracker Modal (Trades + PostgreSQL Review + Screenshot Upload) */}
      <AnimatePresence>
        {dayModalDate ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
            <motion.div
              role="dialog"
              aria-label={`Daily journal for ${dayModalDate}`}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-current/15 p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-current/10 pb-3">
                <div>
                  <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                    Daily Session Tracker
                  </div>
                  <h2 className="mt-0.5 font-mono text-[16px] font-semibold">{dayModalDate}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/ledger?new=1"
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    + Log trade
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDayModalDate(null)}
                    aria-label="Close daily panel"
                    className="rounded-lg p-1 opacity-65 hover:bg-current/10 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                <div>
                  <div className="mb-2 text-[11.5px] font-semibold">
                    Trades ({filteredTrades.filter((t) => t.dateKey === dayModalDate).length})
                  </div>
                  {filteredTrades.filter((t) => t.dateKey === dayModalDate).length > 0 ? (
                    <div className="space-y-1.5">
                      {filteredTrades
                        .filter((t) => t.dateKey === dayModalDate)
                        .map((t) => (
                          <Link
                            key={t.id}
                            href={`/ledger?trade=${t.id}`}
                            className="flex items-center justify-between rounded-xl border border-current/10 bg-current/[0.03] px-3 py-2 text-[12px] hover:bg-current/[0.06]"
                          >
                            <div>
                              <div className="font-mono font-semibold">
                                {t.symbol} · {t.direction} ({t.quantity})
                              </div>
                              <div className="text-[10.5px] opacity-65">
                                {t.setupName ?? 'Discretionary'} ·{' '}
                                {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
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
                              {money(t.netPnl, currency, true)}
                            </div>
                          </Link>
                        ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-current/15 p-3 text-[11.5px] opacity-65">
                      No trades logged on {dayModalDate}.
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="live-day-journal-note"
                      className="text-[11.5px] font-semibold"
                    >
                      Daily Journal &amp; Reflections
                    </label>
                    <button
                      type="button"
                      disabled={savingDayNote}
                      onClick={async () => {
                        setSavingDayNote(true);
                        try {
                          const fd = new FormData();
                          fd.set('date', dayModalDate);
                          fd.set('notes', dayNotes[dayModalDate] ?? '');
                          await saveDashboardDayJournalAction(fd);
                          setToastMessage(`Saved daily journal for ${dayModalDate}`);
                        } finally {
                          setSavingDayNote(false);
                        }
                      }}
                      style={{ backgroundColor: accentColor }}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {savingDayNote ? 'Saving...' : 'Save Journal'}
                    </button>
                  </div>
                  <textarea
                    id="live-day-journal-note"
                    rows={4}
                    value={dayNotes[dayModalDate] ?? ''}
                    onChange={(e) =>
                      setDayNotes((prev) => ({ ...prev, [dayModalDate]: e.target.value }))
                    }
                    placeholder="Write your execution reflection, emotional notes, and lessons for this day..."
                    className="w-full resize-none rounded-xl border border-current/15 bg-current/[0.03] p-3 text-[12px] leading-relaxed outline-none focus:border-current/35"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold">Chart Screenshots</span>
                    {filteredTrades.some((t) => t.dateKey === dayModalDate) ? (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.04] px-2.5 py-1 text-[11px] font-medium hover:bg-current/10">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{uploadingDayImg ? 'Uploading...' : 'Attach to Trade'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingDayImg}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            const targetTrade = filteredTrades.find(
                              (t) => t.dateKey === dayModalDate,
                            );
                            if (!file || !targetTrade) return;
                            setUploadingDayImg(true);
                            try {
                              const fd = new FormData();
                              fd.set('tradeId', targetTrade.id);
                              fd.set('category', 'review');
                              fd.set('file', file);
                              const res = await fetch('/api/uploads', { method: 'POST', body: fd });
                              if (res.ok) {
                                setToastMessage(`Uploaded screenshot to ${targetTrade.symbol}`);
                                router.refresh();
                              } else {
                                setToastMessage('Upload failed — check file size or permissions');
                              }
                            } finally {
                              setUploadingDayImg(false);
                              e.target.value = '';
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                    ) : (
                      <Link href="/vault" className="text-[11px] underline opacity-75">
                        Open Vault
                      </Link>
                    )}
                  </div>
                  <p className="text-[11px] opacity-65">
                    Screenshots attached here are encrypted and stored in your private{' '}
                    <Link href="/vault" className="underline">
                      Trade Vault
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {toastMessage ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="sl-popover fixed right-5 bottom-20 z-50 rounded-xl border border-[color:var(--color-line)] px-3.5 py-2 text-[12px] font-medium shadow-lg"
          >
            {toastMessage}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
