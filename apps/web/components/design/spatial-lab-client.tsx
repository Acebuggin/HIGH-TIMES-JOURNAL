'use client';

import * as React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar as CalendarIcon,
  Receipt,
  TrendingUp,
  ShieldCheck,
  FileText,
  Sun,
  Moon,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import './spatial-materials.css';
import { SpatialArtwork, type SpatialConcept } from './spatial-artwork';
import { SpatialWindowFrame, type SpatialWindowRect } from './spatial-window-frame';
import {
  SYNTHETIC_CALENDAR_DAYS,
  SYNTHETIC_EQUITY_CURVE,
  SYNTHETIC_PROP_ACCOUNT,
  SYNTHETIC_RECEIPT,
  SYNTHETIC_TRADES,
  type SyntheticTrade,
} from './spatial-lab-data';

type WindowId = 'calendar' | 'receipt' | 'performance' | 'prop' | 'trade';

interface WindowMeta {
  id: WindowId;
  title: string;
  shortTitle: string;
  tier: 'primary' | 'secondary';
  badge?: string;
}

const WINDOW_METAS: WindowMeta[] = [
  { id: 'calendar', title: 'Trading Calendar', shortTitle: 'Calendar', tier: 'primary', badge: 'Dec 2026' },
  { id: 'receipt', title: 'Daily Receipt', shortTitle: 'Daily Receipt', tier: 'secondary', badge: 'Dec 5' },
  { id: 'performance', title: 'Performance Lab', shortTitle: 'Performance Lab', tier: 'secondary', badge: '14 Trades' },
  { id: 'prop', title: 'Prop Account', shortTitle: 'Prop Account', tier: 'secondary', badge: 'Apex 50K' },
  { id: 'trade', title: 'Selected Trade', shortTitle: 'Selected Trade', tier: 'secondary' },
];

const CONCEPT_OPTIONS: { id: SpatialConcept; label: string }[] = [
  { id: 'silver-spatial', label: 'Silver Spatial' },
  { id: 'crystal', label: 'Crystal' },
  { id: 'titanium', label: 'Titanium' },
];

const DEFAULT_OPEN_WINDOWS: Record<WindowId, boolean> = {
  calendar: true,
  receipt: true,
  performance: true,
  prop: true,
  trade: false,
};

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function snap16(value: number): number {
  return Math.round(value / 16) * 16;
}

function formatCurrency(value: number, showSign = false): string {
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (value < 0) return `-$${abs}`;
  if (showSign && value > 0) return `+$${abs}`;
  return `$${abs}`;
}

function formatPrice(value: number): string {
  if (value < 10) return value.toFixed(4);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function layoutForConcept(
  concept: SpatialConcept,
  stageWidth: number,
  stageHeight: number,
): Record<WindowId, SpatialWindowRect> {
  const safeW = Math.max(940, stageWidth);
  const safeH = Math.max(700, stageHeight);

  const topReserve = 58;
  const bottomReserve = 78;
  const usableH = Math.max(560, safeH - topReserve - bottomReserve);

  // Cap effective composition width so ultra-wide screens keep generous negative space
  const compW = clamp(safeW - 48, 920, 1280);
  const offsetX = Math.round((safeW - compW) / 2);
  const offsetY = topReserve + Math.max(0, Math.round((usableH - Math.min(usableH, 740)) / 2));
  const compH = Math.min(usableH, 740);
  const gap = 16;

  if (concept === 'crystal') {
    const leftW = clamp(snap16(compW * 0.45), 400, 520);
    const rightW = clamp(snap16(compW - leftW - gap), 420, 560);
    const calH = clamp(snap16(compH * 0.68), 416, 464);
    const recW = clamp(snap16(leftW * 0.74), 296, 384);
    const recH = clamp(snap16(compH - calH - gap), 152, 216);
    const propH = clamp(snap16(compH * 0.34), 200, 248);
    const perfH = clamp(snap16(compH - propH - gap), 272, 352);

    return {
      calendar: { x: offsetX, y: offsetY, width: leftW, height: calH, z: 30 },
      receipt: { x: offsetX, y: offsetY + calH + gap, width: recW, height: recH, z: 20 },
      prop: { x: offsetX + leftW + gap, y: offsetY, width: rightW, height: propH, z: 21 },
      performance: {
        x: offsetX + leftW + gap,
        y: offsetY + propH + gap,
        width: rightW,
        height: perfH,
        z: 22,
      },
      trade: {
        x: Math.round(safeW / 2 - 208),
        y: Math.max(topReserve, Math.round(safeH / 2 - 176)),
        width: 416,
        height: 336,
        z: 35,
      },
    };
  }

  if (concept === 'titanium') {
    const leftW = clamp(snap16(compW * 0.38), 352, 448);
    const rightW = clamp(snap16(compW - leftW - gap), 496, 656);
    const propH = clamp(snap16(compH * 0.35), 200, 248);
    const perfH = clamp(snap16(compH - propH - gap), 272, 336);
    const calH = clamp(snap16(compH * 0.68), 416, 464);
    const recW = clamp(snap16(rightW * 0.64), 320, 416);
    const recH = clamp(snap16(compH - calH - gap), 152, 216);

    return {
      prop: { x: offsetX, y: offsetY, width: leftW, height: propH, z: 21 },
      performance: {
        x: offsetX,
        y: offsetY + propH + gap,
        width: leftW,
        height: perfH,
        z: 22,
      },
      calendar: {
        x: offsetX + leftW + gap,
        y: offsetY,
        width: rightW,
        height: calH,
        z: 30,
      },
      receipt: {
        x: offsetX + leftW + gap + (rightW - recW),
        y: offsetY + calH + gap,
        width: recW,
        height: recH,
        z: 20,
      },
      trade: {
        x: Math.round(safeW / 2 - 208),
        y: Math.max(topReserve, Math.round(safeH / 2 - 176)),
        width: 416,
        height: 336,
        z: 35,
      },
    };
  }

  // Default: silver-spatial
  const leftW = clamp(snap16(compW * 0.46), 416, 544);
  const rightW = clamp(snap16(compW - leftW - gap), 432, 576);
  const calH = clamp(snap16(compH * 0.68), 416, 464);
  const recH = clamp(snap16(compH - calH - gap), 152, 216);
  const perfH = clamp(snap16(compH * 0.48), 272, 352);
  const propH = clamp(snap16(compH - perfH - gap), 200, 248);

  return {
    calendar: { x: offsetX, y: offsetY, width: leftW, height: calH, z: 30 },
    receipt: { x: offsetX, y: offsetY + calH + gap, width: leftW, height: recH, z: 20 },
    performance: { x: offsetX + leftW + gap, y: offsetY, width: rightW, height: perfH, z: 22 },
    prop: {
      x: offsetX + leftW + gap,
      y: offsetY + perfH + gap,
      width: rightW,
      height: propH,
      z: 21,
    },
    trade: {
      x: Math.round(safeW / 2 - 208),
      y: Math.max(topReserve, Math.round(safeH / 2 - 176)),
      width: 416,
      height: 336,
      z: 35,
    },
  };
}

interface EquityTooltipPayloadItem {
  value?: number;
  payload?: {
    date: string;
    equity: number;
    drawdown: number;
  };
}

function EquityTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: EquityTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="sl-popover rounded-lg px-2.5 py-2 text-[11px] leading-tight">
      <div className="font-mono text-[10px] opacity-70">{point.date}</div>
      <div className="mt-1 font-mono font-semibold tabular-nums">
        {formatCurrency(point.equity)}
      </div>
      <div className="mt-0.5 font-mono text-[10px] opacity-75 tabular-nums">
        DD: {formatCurrency(-point.drawdown)}
      </div>
    </div>
  );
}

function getMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function SpatialLabClient() {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = React.useRef<HTMLDivElement | null>(null);

  const [concept, setConcept] = React.useState<SpatialConcept>('silver-spatial');
  const [dark, setDark] = React.useState<boolean>(false);
  const [stageSize, setStageSize] = React.useState<{ width: number; height: number }>({
    width: 1136,
    height: 856,
  });

  const [openWindows, setOpenWindows] = React.useState<Record<WindowId, boolean>>(
    DEFAULT_OPEN_WINDOWS,
  );
  const [focusedId, setFocusedId] = React.useState<WindowId>('calendar');
  const [rects, setRects] = React.useState<Record<WindowId, SpatialWindowRect>>(() =>
    layoutForConcept('silver-spatial', 1136, 856),
  );
  const zCounterRef = React.useRef<number>(40);

  // Domain state
  const [calendarMonth, setCalendarMonth] = React.useState<'2026-11' | '2026-12'>('2026-12');
  const [selectedDate, setSelectedDate] = React.useState<string>('2026-12-05');
  const [selectedTradeId, setSelectedTradeId] = React.useState<string>('sl-tr-13');
  const [sessionNote, setSessionNote] = React.useState<string>(
    'London Open MNQ expansion + NY Pullback ES continuation. Zero rule breaks.',
  );

  // Measure stage reliably on mount & resize
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const nextW = el.clientWidth || 1136;
      const nextH = el.clientHeight || 856;
      setStageSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Recompute layout when concept or stage dimensions change
  React.useEffect(() => {
    setRects(layoutForConcept(concept, stageSize.width, stageSize.height));
  }, [concept, stageSize.width, stageSize.height]);

  const isCompact = stageSize.width < 920;

  const calendarByDate = React.useMemo(() => {
    const map = new Map<string, (typeof SYNTHETIC_CALENDAR_DAYS)[number]>();
    for (const day of SYNTHETIC_CALENDAR_DAYS) {
      map.set(day.date, day);
    }
    return map;
  }, []);

  const selectedDaySummary = calendarByDate.get(selectedDate) ?? null;

  const dayTrades = React.useMemo(
    () => SYNTHETIC_TRADES.filter((t) => t.date === selectedDate),
    [selectedDate],
  );

  const selectedTrade: SyntheticTrade = React.useMemo(
    () => SYNTHETIC_TRADES.find((t) => t.id === selectedTradeId) ?? SYNTHETIC_TRADES[0],
    [selectedTradeId],
  );

  const focusWindow = React.useCallback((id: string) => {
    const winId = id as WindowId;
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setFocusedId(winId);
    setOpenWindows((prev) => (prev[winId] ? prev : { ...prev, [winId]: true }));
    setRects((prev) => ({
      ...prev,
      [winId]: { ...prev[winId], z: nextZ },
    }));
  }, []);

  const minimizeWindow = React.useCallback((id: string) => {
    const winId = id as WindowId;
    setOpenWindows((prev) => ({ ...prev, [winId]: false }));
  }, []);

  const toggleFromDock = React.useCallback(
    (id: WindowId) => {
      if (openWindows[id] && focusedId === id) {
        minimizeWindow(id);
      } else {
        focusWindow(id);
      }
    },
    [openWindows, focusedId, focusWindow, minimizeWindow],
  );

  const handleDragEnd = React.useCallback((id: string, next: { x: number; y: number }) => {
    const winId = id as WindowId;
    setRects((prev) => ({
      ...prev,
      [winId]: { ...prev[winId], x: next.x, y: next.y },
    }));
  }, []);

  const handleResizeEnd = React.useCallback(
    (id: string, next: { width: number; height: number }) => {
      const winId = id as WindowId;
      setRects((prev) => ({
        ...prev,
        [winId]: { ...prev[winId], width: next.width, height: next.height },
      }));
    },
    [],
  );

  const handleReset = React.useCallback(() => {
    setOpenWindows(DEFAULT_OPEN_WINDOWS);
    setFocusedId('calendar');
    setCalendarMonth('2026-12');
    setSelectedDate('2026-12-05');
    setSelectedTradeId('sl-tr-13');
    setRects(layoutForConcept(concept, stageSize.width, stageSize.height));
  }, [concept, stageSize.width, stageSize.height]);

  const handleSelectDate = React.useCallback(
    (dateStr: string) => {
      setSelectedDate(dateStr);
      const firstForDay = SYNTHETIC_TRADES.find((t) => t.date === dateStr);
      if (firstForDay) {
        setSelectedTradeId(firstForDay.id);
      }
    },
    [],
  );

  const handleSelectTrade = React.useCallback(
    (trade: SyntheticTrade, openTradeWindow = true) => {
      setSelectedTradeId(trade.id);
      setSelectedDate(trade.date);
      setCalendarMonth(trade.date.startsWith('2026-11') ? '2026-11' : '2026-12');
      if (openTradeWindow) {
        focusWindow('trade');
      }
    },
    [focusWindow],
  );

  const year = 2026;
  const monthIndex = calendarMonth === '2026-11' ? 10 : 11;
  const monthLabel = calendarMonth === '2026-11' ? 'November 2026' : 'December 2026';
  const monthCells = React.useMemo(() => getMonthGrid(year, monthIndex), [monthIndex]);

  const dockIcons: Record<WindowId, React.ReactNode> = {
    calendar: <CalendarIcon className="h-4 w-4" />,
    receipt: <Receipt className="h-4 w-4" />,
    performance: <TrendingUp className="h-4 w-4" />,
    prop: <ShieldCheck className="h-4 w-4" />,
    trade: <FileText className="h-4 w-4" />,
  };

  const profitProgressPct = Math.min(
    100,
    Math.round(
      ((SYNTHETIC_PROP_ACCOUNT.balance - SYNTHETIC_PROP_ACCOUNT.startingBalance) /
        SYNTHETIC_PROP_ACCOUNT.profitTarget) *
        100,
    ),
  );
  const drawdownRemaining =
    SYNTHETIC_PROP_ACCOUNT.maxDrawdown - SYNTHETIC_PROP_ACCOUNT.drawdownUsed;

  return (
    <div
      className="spatial-lab-root relative z-0 flex min-h-screen flex-col overflow-x-hidden"
      data-concept={concept}
      data-dark={dark ? 'true' : 'false'}
      style={{ color: dark ? '#f1f5f9' : '#0f141c' }}
    >
      <SpatialArtwork concept={concept} dark={dark} />

      {/* Compact 44px OS Top Bar */}
      <header className="sl-topbar sticky top-0 z-50 flex items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-current opacity-85"
            />
            <span className="truncate text-[11.5px] font-semibold tracking-[0.08em] uppercase">
              HIGH TIMES TRADINGS
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Spatial material concept"
            className="hidden items-center gap-1 rounded-full border border-current/10 bg-current/[0.04] p-0.5 sm:flex"
          >
            {CONCEPT_OPTIONS.map((opt) => {
              const selected = concept === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setConcept(opt.id)}
                  style={{
                    backgroundColor: selected
                      ? dark
                        ? 'rgba(248, 250, 252, 0.18)'
                        : 'rgba(15, 20, 28, 0.12)'
                      : 'transparent',
                    color: 'var(--sl-ink)',
                  }}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[11px] font-medium',
                    selected ? 'shadow-xs' : 'opacity-65 hover:opacity-100',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden font-mono text-[11px] opacity-70 md:inline">
            Sat, Dec 5
          </span>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-7 items-center gap-1.5 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="flex h-7 items-center gap-1 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>

          <span className="hidden rounded-full border border-current/12 px-2 py-0.5 font-mono text-[10px] opacity-65 xl:inline">
            Dev Lab · Synthetic
          </span>
        </div>
      </header>

      {/* Main Spatial Desktop Area */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_304px]">
        {/* Spatial Window Stage */}
        <main
          ref={stageRef}
          className={cn(
            'relative min-h-[680px] lg:min-h-0',
            isCompact ? 'flex flex-col gap-3 p-4 pb-24' : 'overflow-hidden',
          )}
        >
          {/* Top-Left Open-Window Navigator Pill */}
          <nav
            aria-label="Open windows"
            className={cn(
              'sl-pill-nav z-40 flex flex-wrap items-center gap-1 rounded-full px-2 py-1',
              isCompact ? 'self-start' : 'absolute top-3 left-4',
            )}
          >
            {WINDOW_METAS.map((win) => {
              const isOpen = openWindows[win.id];
              const isFocused = isOpen && focusedId === win.id;
              return (
                <button
                  key={win.id}
                  type="button"
                  onClick={() => focusWindow(win.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition',
                    isFocused
                      ? 'bg-current/12 opacity-100'
                      : isOpen
                        ? 'opacity-80 hover:bg-current/[0.06] hover:opacity-100'
                        : 'opacity-45 hover:bg-current/[0.06] hover:opacity-80',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isFocused
                        ? 'bg-emerald-500'
                        : isOpen
                          ? 'bg-current opacity-60'
                          : 'border border-current bg-transparent opacity-50',
                    )}
                  />
                  <span>{win.shortTitle}</span>
                </button>
              );
            })}
          </nav>

          {/* Floating Windows */}
          <AnimatePresence>
            {openWindows.calendar ? (
              <SpatialWindowFrame
                key="calendar"
                id="calendar"
                title="Trading Calendar"
                badge={monthLabel}
                tier="primary"
                active={focusedId === 'calendar'}
                rect={rects.calendar}
                compact={isCompact}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex h-full flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[13px] font-semibold tracking-tight">
                      {monthLabel}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCalendarMonth('2026-12');
                          handleSelectDate('2026-12-05');
                        }}
                        className="rounded-md border border-current/12 px-2 py-0.5 text-[10.5px] font-medium transition hover:bg-current/10"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        aria-label="Previous month"
                        onClick={() => setCalendarMonth('2026-11')}
                        disabled={calendarMonth === '2026-11'}
                        className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 transition hover:bg-current/10 disabled:opacity-35"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next month"
                        onClick={() => setCalendarMonth('2026-12')}
                        disabled={calendarMonth === '2026-12'}
                        className="flex h-6 w-6 items-center justify-center rounded-md border border-current/12 transition hover:bg-current/10 disabled:opacity-35"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 7-column calendar grid */}
                  <div className="grid grid-cols-7 gap-y-1 text-center">
                    {WEEKDAYS.map((wd) => (
                      <div
                        key={wd}
                        className="pb-1 text-[10px] font-medium tracking-wide uppercase opacity-50"
                      >
                        {wd}
                      </div>
                    ))}
                    {monthCells.map((day, idx) => {
                      if (day === null) {
                        return <div key={`empty-${idx}`} className="h-9" />;
                      }
                      const dayStr = String(day).padStart(2, '0');
                      const dateStr = `${calendarMonth}-${dayStr}`;
                      const summary = calendarByDate.get(dateStr);
                      const isSelected = selectedDate === dateStr;
                      const isWin = summary && summary.netPnl > 0;
                      const isLoss = summary && summary.netPnl < 0;

                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => handleSelectDate(dateStr)}
                          className="group flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg transition hover:bg-current/[0.06]"
                        >
                          <span
                            className={cn(
                              'flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11.5px] tabular-nums transition',
                              isSelected
                                ? 'bg-rose-500 font-semibold text-white shadow-xs'
                                : 'group-hover:bg-current/10',
                            )}
                          >
                            {day}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              'h-1 w-1 rounded-full',
                              isWin
                                ? 'bg-emerald-500'
                                : isLoss
                                  ? 'bg-rose-500'
                                  : 'bg-transparent',
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Inline Trades */}
                  <div className="mt-auto border-t border-current/10 pt-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium opacity-75">
                        {selectedDate} · {dayTrades.length}{' '}
                        {dayTrades.length === 1 ? 'trade' : 'trades'}
                      </span>
                      {selectedDaySummary ? (
                        <span
                          className={cn(
                            'font-mono font-semibold tabular-nums',
                            selectedDaySummary.netPnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {formatCurrency(selectedDaySummary.netPnl, true)}
                        </span>
                      ) : (
                        <span className="text-[10.5px] opacity-50">No executions</span>
                      )}
                    </div>

                    {dayTrades.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {dayTrades.map((trade) => {
                          const isCurrent = trade.id === selectedTradeId;
                          return (
                            <button
                              key={trade.id}
                              type="button"
                              onClick={() => handleSelectTrade(trade, true)}
                              className={cn(
                                'flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] transition',
                                isCurrent
                                  ? 'border-current/25 bg-current/10'
                                  : 'border-current/8 bg-current/[0.03] hover:bg-current/[0.07]',
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="font-mono font-semibold">{trade.symbol}</span>
                                <span className="rounded bg-current/10 px-1.5 py-0.5 text-[10px] opacity-80">
                                  {trade.direction}
                                </span>
                                <span className="truncate text-[11px] opacity-65">
                                  {trade.setup}
                                </span>
                              </div>
                              <span
                                className={cn(
                                  'shrink-0 font-mono font-semibold tabular-nums',
                                  trade.netPnl >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400',
                                )}
                              >
                                {formatCurrency(trade.netPnl, true)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-current/12 px-2.5 py-2 text-[11px] opacity-55">
                        Select a marked trading day to inspect executions.
                      </div>
                    )}
                  </div>
                </div>
              </SpatialWindowFrame>
            ) : null}

            {openWindows.receipt ? (
              <SpatialWindowFrame
                key="receipt"
                id="receipt"
                title="Daily Receipt"
                badge="Dec 5"
                tier="secondary"
                active={focusedId === 'receipt'}
                rect={rects.receipt}
                compact={isCompact}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex h-full flex-col justify-between gap-2">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-[10.5px] tracking-wide uppercase opacity-60">
                        Realised P&amp;L
                      </div>
                      <div className="font-mono text-xl font-semibold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
                        {formatCurrency(SYNTHETIC_RECEIPT.pnl, true)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[11.5px] font-semibold tabular-nums">
                        {SYNTHETIC_RECEIPT.wins}W / {SYNTHETIC_RECEIPT.losses}L
                      </div>
                      <div className="text-[10.5px] opacity-70">
                        {SYNTHETIC_RECEIPT.rulesFollowed}
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-1 border-t border-current/10 pt-2">
                    {SYNTHETIC_RECEIPT.steps.map((step) => (
                      <li
                        key={step}
                        className="flex items-center gap-1.5 text-[11px] opacity-85"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-500" />
                        <span className="truncate">{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </SpatialWindowFrame>
            ) : null}

            {openWindows.performance ? (
              <SpatialWindowFrame
                key="performance"
                id="performance"
                title="Performance Lab"
                badge="Equity Curve"
                tier="secondary"
                active={focusedId === 'performance'}
                rect={rects.performance}
                compact={isCompact}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex h-full flex-col gap-2.5">
                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-current/10 bg-current/[0.03] px-2.5 py-1.5">
                    <div>
                      <div className="text-[10px] opacity-60">Net Profit</div>
                      <div className="font-mono text-[12.5px] font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                        +$2,840.00
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-60">Win Rate</div>
                      <div className="font-mono text-[12.5px] font-semibold tabular-nums">
                        78.6% win
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-60">Max DD</div>
                      <div className="whitespace-nowrap font-mono text-[12.5px] font-semibold tabular-nums">
                        $420.00
                      </div>
                    </div>
                  </div>

                  <div className="min-h-[140px] w-full flex-1 overflow-hidden">
                    <ResponsiveContainer
                      key={`${concept}-${rects.performance.width}-${rects.performance.height}`}
                      width="100%"
                      height="100%"
                    >
                      <AreaChart
                        data={SYNTHETIC_EQUITY_CURVE}
                        margin={{ top: 8, right: 14, left: -12, bottom: 4 }}
                      >
                        <defs>
                          <linearGradient id="sl-eq-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="0%"
                              stopColor={dark ? '#94a3b8' : '#334155'}
                              stopOpacity={0.32}
                            />
                            <stop
                              offset="100%"
                              stopColor={dark ? '#94a3b8' : '#334155'}
                              stopOpacity={0.02}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={dark ? 'rgba(226,232,240,0.08)' : 'rgba(15,20,28,0.08)'}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(val: string) => val.slice(5)}
                          tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.55 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={22}
                        />
                        <YAxis
                          domain={[50000, 53000]}
                          ticks={[50000, 51000, 52000, 53000]}
                          tickFormatter={(val: number) => `$${Math.round(val / 1000)}k`}
                          tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.55 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<EquityTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="equity"
                          stroke={dark ? '#e2e8f0' : '#0f172a'}
                          strokeWidth={1.75}
                          fill="url(#sl-eq-fill)"
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </SpatialWindowFrame>
            ) : null}

            {openWindows.prop ? (
              <SpatialWindowFrame
                key="prop"
                id="prop"
                title="Prop Account"
                badge={SYNTHETIC_PROP_ACCOUNT.status}
                tier="secondary"
                active={focusedId === 'prop'}
                rect={rects.prop}
                compact={isCompact}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex h-full flex-col justify-between gap-2.5">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-[11px] font-medium opacity-70">
                        {SYNTHETIC_PROP_ACCOUNT.label}
                      </div>
                      <div className="font-mono text-lg font-semibold tracking-tight tabular-nums">
                        {formatCurrency(SYNTHETIC_PROP_ACCOUNT.balance)}
                      </div>
                    </div>
                    <span className="rounded-full border border-current/12 px-2 py-0.5 font-mono text-[10.5px] tabular-nums">
                      {SYNTHETIC_PROP_ACCOUNT.consistencyPct}% consistency
                    </span>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="opacity-70">Profit Target</span>
                      <span className="font-mono font-medium tabular-nums">
                        $2,840 / $3,000 ({profitProgressPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${profitProgressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-current/10 pt-2 text-[11px]">
                    <div>
                      <div className="text-[10px] opacity-60">Trailing DD Headroom</div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatCurrency(drawdownRemaining)} left
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] opacity-60">Daily Loss Limit</div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatCurrency(SYNTHETIC_PROP_ACCOUNT.dailyLossLimit)}
                      </div>
                    </div>
                  </div>
                </div>
              </SpatialWindowFrame>
            ) : null}

            {openWindows.trade ? (
              <SpatialWindowFrame
                key="trade"
                id="trade"
                title="Selected Trade"
                badge={selectedTrade.symbol}
                tier="secondary"
                active={focusedId === 'trade'}
                rect={rects.trade}
                compact={isCompact}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex h-full flex-col justify-between gap-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-semibold">
                          {selectedTrade.symbol}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-current/15 px-2 py-0.5 text-[10.5px] font-medium">
                          {selectedTrade.direction === 'Long' ? (
                            <ArrowUpRight className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3 text-rose-500" />
                          )}
                          {selectedTrade.direction} · {selectedTrade.qty}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10.5px] opacity-65">
                        {selectedTrade.date} at {selectedTrade.time} · {selectedTrade.assetClass}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={cn(
                          'font-mono text-base font-semibold tabular-nums',
                          selectedTrade.netPnl >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400',
                        )}
                      >
                        {formatCurrency(selectedTrade.netPnl, true)}
                      </div>
                      <div className="font-mono text-[10.5px] opacity-70 tabular-nums">
                        {selectedTrade.rMultiple >= 0 ? '+' : ''}
                        {selectedTrade.rMultiple.toFixed(2)}R
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-current/10 bg-current/[0.03] p-2.5 text-[11px]">
                    <div>
                      <div className="text-[10px] opacity-60">Entry</div>
                      <div className="font-mono font-medium tabular-nums">
                        {formatPrice(selectedTrade.entryPrice)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-60">Exit</div>
                      <div className="font-mono font-medium tabular-nums">
                        {formatPrice(selectedTrade.exitPrice)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-60">Fees</div>
                      <div className="font-mono font-medium tabular-nums">
                        {formatCurrency(selectedTrade.fees)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11.5px]">
                    <div className="flex items-center justify-between">
                      <span className="opacity-60">Setup</span>
                      <span className="font-medium">{selectedTrade.setup}</span>
                    </div>
                    <p className="rounded-lg border border-current/10 bg-current/[0.03] p-2 text-[11px] leading-relaxed opacity-85">
                      {selectedTrade.note}
                    </p>
                  </div>
                </div>
              </SpatialWindowFrame>
            ) : null}
          </AnimatePresence>

          {/* Centered Floating Application Dock */}
          <div className="pointer-events-none fixed right-0 bottom-3.5 left-0 z-40 flex justify-center lg:right-[304px]">
            <nav
              aria-label="Application dock"
              className="sl-dock pointer-events-auto flex items-center gap-1.5 rounded-2xl px-2.5 py-1.5"
            >
              {WINDOW_METAS.map((win) => {
                const isOpen = openWindows[win.id];
                const isFocused = isOpen && focusedId === win.id;
                return (
                  <motion.button
                    key={win.id}
                    type="button"
                    aria-label={win.title}
                    title={win.title}
                    onClick={() => toggleFromDock(win.id)}
                    whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.06 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                    className={cn(
                      'relative flex h-9 w-9 flex-col items-center justify-center rounded-xl border transition-colors',
                      isFocused
                        ? 'border-current/25 bg-current/12 opacity-100'
                        : isOpen
                          ? 'border-current/10 bg-current/[0.05] opacity-85 hover:opacity-100'
                          : 'border-transparent opacity-55 hover:bg-current/[0.06] hover:opacity-90',
                    )}
                  >
                    {dockIcons[win.id]}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-0.5 h-1 w-1 rounded-full transition-opacity',
                        isFocused
                          ? 'bg-emerald-500 opacity-100'
                          : isOpen
                            ? 'bg-current opacity-65'
                            : 'opacity-0',
                      )}
                    />
                  </motion.button>
                );
              })}
            </nav>
          </div>
        </main>

        {/* Persistent Right Contextual Trading Inspector */}
        <aside className="sl-inspector z-30 flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between border-b border-current/10 pb-2.5">
            <div>
              <div className="text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                Contextual Inspector
              </div>
              <div className="mt-0.5 font-mono text-[12.5px] font-semibold">
                {selectedDate}
              </div>
            </div>
            <span className="rounded-full border border-current/12 px-2 py-0.5 font-mono text-[10px] opacity-70">
              {selectedDaySummary ? `${selectedDaySummary.tradeCount} exec` : 'Idle'}
            </span>
          </div>

          {/* Quick Day Switcher */}
          <div>
            <div className="mb-1.5 text-[10.5px] font-medium opacity-65">
              Recent Trading Days
            </div>
            <div className="flex flex-wrap gap-1">
              {SYNTHETIC_CALENDAR_DAYS.slice(-6).map((d) => {
                const active = d.date === selectedDate;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => {
                      setCalendarMonth(d.date.startsWith('2026-11') ? '2026-11' : '2026-12');
                      handleSelectDate(d.date);
                    }}
                    className={cn(
                      'rounded-md border px-2 py-1 font-mono text-[10.5px] transition',
                      active
                        ? 'border-current/30 bg-current/12 font-semibold'
                        : 'border-current/10 opacity-70 hover:bg-current/[0.06] hover:opacity-100',
                    )}
                  >
                    {d.date.slice(5)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Trade Switcher */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-medium opacity-65">
              <span>Selected Trade</span>
              <button
                type="button"
                onClick={() => focusWindow('trade')}
                className="underline decoration-current/30 underline-offset-2 hover:opacity-100"
              >
                Open window
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {SYNTHETIC_TRADES.slice(-4).map((t) => {
                const active = t.id === selectedTradeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTrade(t, false)}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition',
                      active
                        ? 'border-current/25 bg-current/10'
                        : 'border-current/8 bg-current/[0.02] hover:bg-current/[0.06]',
                    )}
                  >
                    <span className="font-mono font-medium">
                      {t.symbol} · {t.date.slice(5)}
                    </span>
                    <span
                      className={cn(
                        'font-mono font-semibold tabular-nums',
                        t.netPnl >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {formatCurrency(t.netPnl, true)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Trade Snapshot */}
          <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="font-mono font-semibold">
                {selectedTrade.symbol} ({selectedTrade.direction})
              </span>
              <span className="font-mono text-[10.5px] opacity-70">
                {selectedTrade.rMultiple >= 0 ? '+' : ''}
                {selectedTrade.rMultiple.toFixed(2)}R
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[10.5px] opacity-80">
              <div>In: {formatPrice(selectedTrade.entryPrice)}</div>
              <div className="text-right">Out: {formatPrice(selectedTrade.exitPrice)}</div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed opacity-75">
              {selectedTrade.note}
            </p>
          </div>

          {/* Interactive Session-Note Scratchpad */}
          <div className="mt-auto flex flex-col gap-1.5">
            <label
              htmlFor="sl-session-note"
              className="text-[10.5px] font-medium opacity-65"
            >
              Session Scratchpad
            </label>
            <textarea
              id="sl-session-note"
              rows={4}
              value={sessionNote}
              onChange={(e) => setSessionNote(e.target.value)}
              className="w-full resize-none rounded-xl border border-current/12 bg-current/[0.04] p-2.5 text-[11.5px] leading-relaxed outline-none transition focus:border-current/30"
              placeholder="Jot execution observations..."
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
