'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  GripHorizontal,
  LayoutGrid,
  LineChart,
  PanelRight,
  PanelTop,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { cn, money, pct, pnlClass } from '@/lib/utils';

type WorkspaceMode = 'standard' | 'windows';
type WindowId = 'calendar' | 'equity' | 'session' | 'trades' | 'playbook';

export interface SpatialCalendarDay {
  date: string;
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
}

export interface SpatialStrategyItem {
  id: string;
  name: string;
  entryRules: string;
  instruments: string[];
}

export interface SpatialSummaryStats {
  netPnl: number;
  winRate: number | null;
  wins: number;
  losses: number;
  count: number;
  tradingDays: number;
  accountCount: number;
  unreviewed: number;
  reviewsThisMonth: number;
  storageLabel: string;
}

interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
}

type LayoutMap = Record<WindowId, WindowRect>;
type OpenMap = Record<WindowId, boolean>;

const STORAGE_MODE_KEY = 'htt.dashboard.workspaceMode.v2';
const STORAGE_LAYOUT_KEY = 'htt.dashboard.windowLayout.v2';
const STORAGE_OPEN_KEY = 'htt.dashboard.openWindows.v2';
const STORAGE_COPILOT_KEY = 'htt.dashboard.copilotOpen.v2';
const GRID_SIZE = 16;
const MIN_X = 12;
const MIN_Y = 12;
const MIN_WIDTH = 280;
const MIN_HEIGHT = 220;
const MAX_HEIGHT = 1200;

function snap(v: number): number {
  return Math.round(v / GRID_SIZE) * GRID_SIZE;
}

function clampRect(rect: WindowRect, canvasWidth: number): WindowRect {
  const maxWidth = Math.max(MIN_WIDTH, canvasWidth - MIN_X * 2);
  const width = Math.min(Math.max(MIN_WIDTH, rect.width), maxWidth);
  const height = Math.min(Math.max(MIN_HEIGHT, rect.height), MAX_HEIGHT);
  const maxX = Math.max(MIN_X, canvasWidth - width - MIN_X);
  const x = Math.min(Math.max(MIN_X, rect.x), maxX);
  const y = Math.max(MIN_Y, rect.y);
  return { ...rect, x, y, width, height };
}

function defaultLayoutForWidth(canvasWidth: number): LayoutMap {
  const leftX = 112;
  const gap = 14;
  const available = Math.max(540, canvasWidth - leftX - MIN_X);
  if (canvasWidth >= 1400) {
    const col1W = Math.round(available * 0.38);
    const col2W = Math.round(available * 0.32);
    const col3W = Math.max(260, available - col1W - col2W - gap * 2);
    const col2X = leftX + col1W + gap;
    const col3X = col2X + col2W + gap;
    return {
      calendar: { x: leftX, y: 12, width: col1W, height: 344, z: 3 },
      equity: { x: leftX, y: 372, width: col1W, height: 292, z: 2 },
      session: { x: col2X, y: 12, width: col2W, height: 244, z: 4 },
      playbook: { x: col2X, y: 272, width: col2W, height: 244, z: 5 },
      trades: { x: col3X, y: 12, width: col3W, height: 504, z: 1 },
    };
  }
  if (canvasWidth >= 980) {
    const leftW = Math.min(480, Math.round(available * 0.54));
    const rightX = leftX + leftW + gap;
    const rightW = Math.max(300, canvasWidth - rightX - MIN_X);
    return {
      calendar: { x: leftX, y: 12, width: leftW, height: 336, z: 3 },
      equity: { x: leftX, y: 364, width: leftW, height: 288, z: 2 },
      session: { x: rightX, y: 12, width: rightW, height: 216, z: 4 },
      playbook: { x: rightX, y: 244, width: rightW, height: 196, z: 5 },
      trades: { x: rightX, y: 456, width: rightW, height: 196, z: 1 },
    };
  }
  const leftW = Math.min(404, Math.max(280, Math.round(available * 0.57)));
  const rightX = leftX + leftW + gap;
  const rightW = Math.max(240, canvasWidth - rightX - MIN_X);
  return {
    calendar: { x: leftX, y: 12, width: leftW, height: 328, z: 3 },
    equity: { x: leftX, y: 356, width: leftW, height: 288, z: 2 },
    session: { x: rightX, y: 12, width: rightW, height: 212, z: 4 },
    playbook: { x: rightX, y: 240, width: rightW, height: 192, z: 5 },
    trades: { x: rightX, y: 448, width: rightW, height: 196, z: 1 },
  };
}

const DEFAULT_LAYOUT: LayoutMap = defaultLayoutForWidth(1100);

const DEFAULT_OPEN: OpenMap = {
  calendar: true,
  equity: true,
  session: true,
  playbook: true,
  trades: true,
};

const WINDOW_META: {
  id: WindowId;
  shortTitle: string;
  title: string;
  subtitle: string;
  href: string;
  icon: typeof CalendarDays;
}[] = [
  { id: 'calendar', shortTitle: 'Calendar', title: 'Trading Calendar', subtitle: 'Daily P&L & session cells', href: '/calendar', icon: CalendarDays },
  { id: 'equity', shortTitle: 'Equity', title: 'Equity Pulse', subtitle: 'Realised P&L curve & extremes', href: '/analytics', icon: LineChart },
  { id: 'session', shortTitle: 'Session', title: "Today's Session", subtitle: 'Daily P&L & process health', href: '/review', icon: ClipboardList },
  { id: 'playbook', shortTitle: 'Playbook', title: 'Playbook & Rules', subtitle: 'Active setups & criteria', href: '/playbook', icon: BookOpen },
  { id: 'trades', shortTitle: 'Trades', title: 'Recent Trades', subtitle: 'Last 8 closed positions', href: '/ledger', icon: LayoutGrid },
];

function SpatialCalendarWidget({
  days,
  currency,
}: {
  days: SpatialCalendarDay[];
  currency: string;
}) {
  const now = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState<{ year: number; month: number }>({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const latest = days[days.length - 1]?.date;
    return latest ?? now.toISOString().slice(0, 10);
  });

  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);

  const monthLabel = new Date(Date.UTC(cursor.year, cursor.month, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month, 1));
    const startOffset = first.getUTCDay();
    const totalDays = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
    const items: ({ date: string; day: number } | null)[] = [];
    for (let i = 0; i < startOffset; i++) items.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      items.push({ date: iso, day: d });
    }
    return items;
  }, [cursor]);

  const selectedData = dayMap.get(selectedDate);

  function shiftMonth(delta: number) {
    setCursor((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[16px] font-semibold tracking-tight text-[color:var(--color-ink)]">{monthLabel}</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
              setSelectedDate(now.toISOString().slice(0, 10));
            }}
            className="rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 py-0.5 text-[11px] font-medium text-[color:var(--color-ink)] hover:bg-[color:var(--color-panel-hover)]"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className="grid h-6 w-6 place-items-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            <ChevronLeft size={12} />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className="grid h-6 w-6 place-items-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            <ChevronRight size={12} />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
        <div>
          <div className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-medium text-[color:var(--color-muted-dim)]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-8" />;
              const info = dayMap.get(cell.date);
              const isSelected = cell.date === selectedDate;
              const isGain = info && info.pnl > 0;
              const isLoss = info && info.pnl < 0;
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => setSelectedDate(cell.date)}
                  className={cn(
                    'relative flex h-8 flex-col items-center justify-center rounded-full text-[11.5px] font-medium transition-colors',
                    isSelected
                      ? 'bg-red-500 text-white shadow-sm'
                      : info
                        ? 'border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-ink)] hover:bg-[color:var(--color-panel-hover)]'
                        : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)]'
                  )}
                >
                  <span>{cell.day}</span>
                  {info && !isSelected ? (
                    <span
                      className={cn(
                        'absolute bottom-1 h-1 w-3 rounded-full',
                        isGain ? 'bg-emerald-500' : isLoss ? 'bg-rose-500' : 'bg-[color:var(--color-blue-400)]'
                      )}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)]/60 p-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <p className="whitespace-nowrap text-[12px] font-semibold text-[color:var(--color-ink)]">{selectedDate}</p>
              <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                {selectedData ? `${selectedData.trades} trade${selectedData.trades === 1 ? '' : 's'}` : '0 trades'}
              </span>
            </div>
            {selectedData ? (
              <div className="mt-2.5 space-y-1.5">
                <p className={cn('font-mono text-[16px] font-semibold tnum', pnlClass(selectedData.pnl))}>
                  {money(selectedData.pnl, currency, true)}
                </p>
                <p className="text-[11px] text-[color:var(--color-muted)]">
                  {selectedData.wins}W / {selectedData.losses}L recorded in session
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-[11.5px] text-[color:var(--color-muted)]">
                No closed trades on this day.
              </p>
            )}
          </div>
          <Link
            href={`/calendar?date=${selectedDate}`}
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[color:var(--color-blue-400)] hover:text-[color:var(--color-ink)]"
          >
            Inspect day in Calendar <ArrowUpRight size={11} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceWindows({
  standardView,
  equityPulse,
  todaysSession,
  recentTrades,
  calendarDays = [],
  strategies = [],
  currency = 'USD',
  summaryStats,
}: {
  standardView: ReactNode;
  equityPulse: ReactNode;
  todaysSession: ReactNode;
  recentTrades: ReactNode;
  calendarDays?: SpatialCalendarDay[];
  strategies?: SpatialStrategyItem[];
  currency?: string;
  summaryStats?: SpatialSummaryStats;
}) {
  const [mode, setMode] = useState<WorkspaceMode>('windows');
  const [layout, setLayout] = useState<LayoutMap>(DEFAULT_LAYOUT);
  const [openWindows, setOpenWindows] = useState<OpenMap>(DEFAULT_OPEN);
  const [copilotOpen, setCopilotOpen] = useState<boolean>(true);
  const [compactStage, setCompactStage] = useState<boolean>(false);
  const topZRef = useRef(6);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(STORAGE_MODE_KEY);
      if (savedMode === 'windows' || savedMode === 'standard') {
        setMode(savedMode);
      }
      const savedOpen = window.localStorage.getItem(STORAGE_OPEN_KEY);
      if (savedOpen) {
        const parsedOpen = JSON.parse(savedOpen) as Partial<OpenMap>;
        setOpenWindows({ ...DEFAULT_OPEN, ...parsedOpen });
      }
      const savedCopilot = window.localStorage.getItem(STORAGE_COPILOT_KEY);
      if (savedCopilot === '0') setCopilotOpen(false);

      const savedLayout = window.localStorage.getItem(STORAGE_LAYOUT_KEY);
      const canvasWidth = canvasRef.current?.clientWidth ?? 790;
      setCompactStage(canvasWidth > 0 && canvasWidth < 840);
      if (savedLayout) {
        const parsed = JSON.parse(savedLayout) as Partial<LayoutMap>;
        const fallback = defaultLayoutForWidth(canvasWidth);
        const merged: LayoutMap = {
          calendar: clampRect(parsed.calendar ?? fallback.calendar, canvasWidth),
          equity: clampRect(parsed.equity ?? fallback.equity, canvasWidth),
          session: clampRect(parsed.session ?? fallback.session, canvasWidth),
          playbook: clampRect(parsed.playbook ?? fallback.playbook, canvasWidth),
          trades: clampRect(parsed.trades ?? fallback.trades, canvasWidth),
        };
        setLayout(merged);
        topZRef.current = Math.max(...Object.values(merged).map((w) => w.z), 5) + 1;
      } else {
        setLayout(defaultLayoutForWidth(canvasWidth));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (!width || width < 280) return;
      setCompactStage(width < 840);
      setLayout((prev) => {
        const hasSaved = Boolean(window.localStorage.getItem(STORAGE_LAYOUT_KEY));
        if (!hasSaved) return defaultLayoutForWidth(width);
        return {
          calendar: clampRect(prev.calendar, width),
          equity: clampRect(prev.equity, width),
          session: clampRect(prev.session, width),
          playbook: clampRect(prev.playbook, width),
          trades: clampRect(prev.trades, width),
        };
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode === 'windows') {
      document.documentElement.dataset.spatial = 'true';
    } else {
      delete document.documentElement.dataset.spatial;
    }
    return () => {
      delete document.documentElement.dataset.spatial;
    };
  }, [mode]);
  function changeMode(next: WorkspaceMode) {
    setMode(next);
    try {
      window.localStorage.setItem(STORAGE_MODE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  function persistLayout(next: LayoutMap) {
    setLayout(next);
    try {
      window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function persistOpen(next: OpenMap) {
    setOpenWindows(next);
    try {
      window.localStorage.setItem(STORAGE_OPEN_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function toggleWindow(id: WindowId) {
    const isOpen = openWindows[id];
    if (!isOpen) {
      persistOpen({ ...openWindows, [id]: true });
      focusWindow(id);
    } else {
      persistOpen({ ...openWindows, [id]: false });
    }
  }

  function focusWindow(id: WindowId) {
    const nextZ = topZRef.current++;
    setLayout((prev) => {
      if (prev[id].z === nextZ - 1 && Object.values(prev).every((w) => w.z <= prev[id].z)) {
        return prev;
      }
      const next = { ...prev, [id]: { ...prev[id], z: nextZ } };
      try {
        window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function resetLayout() {
    topZRef.current = 6;
    try {
      window.localStorage.removeItem(STORAGE_LAYOUT_KEY);
    } catch {
      // Ignore
    }
    const width = canvasRef.current?.clientWidth ?? 1100;
    setLayout(defaultLayoutForWidth(width));
    persistOpen(DEFAULT_OPEN);
  }

  function startDrag(id: WindowId, event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('a,button')) return;
    event.preventDefault();
    focusWindow(id);

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = layout[id];
    const canvasWidth = canvasRef.current?.clientWidth ?? 1160;

    function onMove(moveEvent: PointerEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const maxX = Math.max(MIN_X, canvasWidth - origin.width - MIN_X);
      const nextX = Math.min(Math.max(MIN_X, origin.x + dx), maxX);
      const nextY = Math.max(MIN_Y, origin.y + dy);

      setLayout((prev) => ({
        ...prev,
        [id]: { ...prev[id], x: nextX, y: nextY },
      }));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLayout((prev) => {
        const current = prev[id];
        const maxX = Math.max(MIN_X, canvasWidth - current.width - MIN_X);
        const snappedX = Math.min(Math.max(MIN_X, snap(current.x)), maxX);
        const snappedY = Math.max(MIN_Y, snap(current.y));
        const next: LayoutMap = {
          ...prev,
          [id]: { ...current, x: snappedX, y: snappedY },
        };
        try {
          window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startResize(id: WindowId, event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    focusWindow(id);

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = layout[id];
    const canvasWidth = canvasRef.current?.clientWidth ?? 1160;
    const maxWidth = Math.max(MIN_WIDTH, canvasWidth - origin.x - MIN_X);

    function onMove(moveEvent: PointerEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const nextWidth = Math.min(Math.max(MIN_WIDTH, origin.width + dx), maxWidth);
      const nextHeight = Math.min(Math.max(MIN_HEIGHT, origin.height + dy), MAX_HEIGHT);

      setLayout((prev) => ({
        ...prev,
        [id]: { ...prev[id], width: nextWidth, height: nextHeight },
      }));
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLayout((prev) => {
        const current = prev[id];
        const snappedWidth = Math.min(Math.max(MIN_WIDTH, snap(current.width)), maxWidth);
        const snappedHeight = Math.min(Math.max(MIN_HEIGHT, snap(current.height)), MAX_HEIGHT);
        const next: LayoutMap = {
          ...prev,
          [id]: { ...current, width: snappedWidth, height: snappedHeight },
        };
        try {
          window.localStorage.setItem(STORAGE_LAYOUT_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  const playbookContent = (
    <div className="space-y-2.5">
      {strategies.length === 0 ? (
        <div className="rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)]/60 p-3 text-[12px] text-[color:var(--color-muted)]">
          No strategies saved yet.{' '}
          <Link href="/playbook" className="font-medium text-[color:var(--color-blue-400)] hover:underline">
            Create your first playbook
          </Link>
        </div>
      ) : (
        strategies.slice(0, 4).map((strategy) => (
          <div
            key={strategy.id}
            className="rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)]/60 p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[12.5px] font-semibold text-[color:var(--color-ink)]">{strategy.name}</p>
              {strategy.instruments.length > 0 ? (
                <span className="shrink-0 rounded-full border border-[color:var(--color-line)] px-2 py-0.5 text-[10px] text-[color:var(--color-muted)]">
                  {strategy.instruments.slice(0, 2).join(' · ')}
                </span>
              ) : null}
            </div>
            {strategy.entryRules ? (
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[color:var(--color-muted)]">
                {strategy.entryRules}
              </p>
            ) : null}
          </div>
        ))
      )}
    </div>
  );

  const contentMap: Record<WindowId, ReactNode> = {
    calendar: <SpatialCalendarWidget days={calendarDays} currency={currency} />,
    equity: equityPulse,
    session: todaysSession,
    playbook: playbookContent,
    trades: recentTrades,
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-0.5 text-[11.5px] backdrop-blur-md">
          <button
            type="button"
            onClick={() => changeMode('standard')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors',
              mode === 'standard'
                ? 'bg-[color:var(--color-blue-500)] text-white'
                : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
            )}
          >
            <LayoutGrid size={12} />
            Standard
          </button>
          <button
            type="button"
            onClick={() => changeMode('windows')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors',
              mode === 'windows'
                ? 'bg-[color:var(--color-blue-500)] text-white'
                : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
            )}
          >
            <PanelTop size={12} />
            Glass Windows
          </button>
        </div>

        {mode === 'windows' ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !copilotOpen;
                setCopilotOpen(next);
                try {
                  window.localStorage.setItem(STORAGE_COPILOT_KEY, next ? '1' : '0');
                } catch {
                  // Ignore
                }
              }}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-medium transition-colors',
                copilotOpen
                  ? 'border-[color:var(--color-blue-400)] bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                  : 'border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
              )}
            >
              <PanelRight size={12} />
              Session Rail
            </button>
            <button
              type="button"
              onClick={resetLayout}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 text-[11.5px] font-medium text-[color:var(--color-muted)] transition-colors hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              <RotateCcw size={12} />
              Reset layout
            </button>
          </div>
        ) : null}
      </div>

      {mode === 'standard' ? (
        standardView
      ) : (
        <div className="space-y-3 min-w-0">
          <div className={cn('grid min-w-0 gap-3', copilotOpen ? 'xl:grid-cols-[minmax(0,1fr)_296px]' : 'grid-cols-1')}>
            {/* Main Spatial Glass Stage */}
            <div
              ref={canvasRef}
              className={cn(
                'spatial-stage-backdrop isolate relative min-w-0 w-full rounded-[24px] border border-white/45 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] dark:border-white/10',
                compactStage ? 'flex flex-col gap-3 pb-4' : 'min-h-[744px] overflow-x-auto overflow-y-hidden pb-24'
              )}
            >
              {/* Top-left unified open-window pill */}
              <div
                aria-label="Open windows"
                className={cn(
                  'spatial-window absolute top-3 left-3 z-20 w-[90px] flex-col gap-0.5 rounded-2xl p-1.5',
                  compactStage ? 'hidden' : 'hidden sm:flex'
                )}
              >
                {WINDOW_META.map((win) => {
                  const isOpen = openWindows[win.id];
                  return (
                    <button
                      key={win.id}
                      type="button"
                      onClick={() => {
                        if (!isOpen) {
                          persistOpen({ ...openWindows, [win.id]: true });
                        }
                        focusWindow(win.id);
                      }}
                      className={cn(
                        'flex w-full items-center gap-1.5 rounded-xl px-2 py-1 text-left text-[11px] font-medium transition-colors',
                        isOpen
                          ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                          : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          isOpen ? 'bg-[color:var(--color-blue-400)]' : 'bg-[color:var(--color-muted-dim)]/40'
                        )}
                      />
                      <span className="truncate">{win.shortTitle}</span>
                    </button>
                  );
                })}
              </div>

              {/* Floating Spatial Windows (desktop) / Responsive Stack (mobile & tablet) */}
              {WINDOW_META.filter((w) => openWindows[w.id]).map((win) => {
                const rect = layout[win.id];
                return (
                  <section
                    key={win.id}
                    onPointerDown={() => focusWindow(win.id)}
                    style={
                      compactStage
                        ? undefined
                        : {
                            left: rect.x,
                            top: rect.y,
                            width: rect.width,
                            maxWidth: 'calc(100% - 24px)',
                            height: rect.height,
                            zIndex: rect.z,
                          }
                    }
                    className={cn(
                      'spatial-window flex min-w-0 flex-col overflow-hidden',
                      compactStage ? 'relative w-full' : 'absolute'
                    )}
                  >
                    <header
                      onPointerDown={(e) => startDrag(win.id, e)}
                      className="flex cursor-grab items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] px-4 py-2.5 select-none active:cursor-grabbing"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <win.icon size={13} className="shrink-0 text-[color:var(--color-blue-400)]" />
                        <h2 className="truncate text-[12.5px] font-semibold text-[color:var(--color-ink)]">
                          {win.title}
                        </h2>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Link
                          href={win.href}
                          aria-label={`Open ${win.title} full view`}
                          className="grid h-6 w-6 place-items-center rounded-full text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
                        >
                          <ArrowUpRight size={12} />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Close ${win.title}`}
                          onClick={() => toggleWindow(win.id)}
                          className="grid h-6 w-6 place-items-center rounded-full text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]"
                        >
                          <X size={12} />
                        </button>
                        <GripHorizontal size={13} className="ml-0.5 text-[color:var(--color-muted-dim)]" />
                      </div>
                    </header>

                    <div className="min-h-0 min-w-0 flex-1 overflow-auto p-3.5">{contentMap[win.id]}</div>

                    <div
                      role="separator"
                      aria-label={`Resize ${win.title}`}
                      onPointerDown={(e) => startResize(win.id, e)}
                      className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
                    >
                      <span className="pointer-events-none absolute right-1.5 bottom-1.5 block h-2 w-2 border-r-2 border-b-2 border-[color:var(--color-line-strong)]" />
                    </div>
                  </section>
                );
              })}

              {/* Centered Bottom Spatial Window Dock */}
              <div
                aria-label="Workspace window dock"
                className={cn(
                  'spatial-window z-20 flex items-center justify-center gap-1 rounded-2xl px-2.5 py-1.5',
                  compactStage ? 'mx-auto mt-1 w-fit flex-wrap' : 'absolute bottom-3 left-1/2 -translate-x-1/2'
                )}
              >
                {WINDOW_META.map((win) => {
                  const active = openWindows[win.id];
                  return (
                    <button
                      key={win.id}
                      type="button"
                      onClick={() => toggleWindow(win.id)}
                      className={cn(
                        'relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium transition-colors',
                        active
                          ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                          : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                      )}
                    >
                      <win.icon size={14} />
                      <span>{win.shortTitle}</span>
                      {active ? (
                        <span className="h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right-Side Collapsible Session Rail */}
            {copilotOpen ? (
              <aside
                aria-label="Session Assistant"
                className="spatial-window flex min-w-0 flex-col justify-between p-4"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-[color:var(--color-ink)] text-[color:var(--color-ink-inverse)]">
                        <Sparkles size={13} />
                      </span>
                      <div>
                        <p className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">Session Brief</p>
                        <p className="text-[10.5px] text-[color:var(--color-muted)]">Quick actions &amp; discipline</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-line)] px-2 py-0.5 text-[10px] text-[color:var(--color-gain)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Ready
                    </span>
                  </div>

                  <div className="space-y-2 rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)]/55 p-3 text-[12px]">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                      What&apos;s open
                    </p>
                    <p className="text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                      {summaryStats
                        ? `${summaryStats.count} recorded positions across ${summaryStats.tradingDays} sessions. ${summaryStats.unreviewed} trade${summaryStats.unreviewed === 1 ? '' : 's'} awaiting review.`
                        : 'Drag, snap, and resize windows or spawn any module from the dock.'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                      Quick actions
                    </p>
                    {[
                      { href: '/ledger?new=1', label: 'Add manual trade', note: 'Log entry, stop, fees & screenshots', icon: Plus },
                      { href: '/import', label: 'Import broker CSV', note: 'Use saved column mapping templates', icon: Upload },
                      { href: '/review', label: 'Write daily review', note: 'Grade execution & discipline', icon: ClipboardList },
                      { href: '/vault', label: 'Open screenshot vault', note: 'Inspect & annotate charts', icon: ArrowUpRight },
                    ].map((action) => (
                      <Link
                        key={action.href}
                        href={action.href}
                        className="flex items-start gap-2.5 rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-panel)]/70 p-2.5 transition-colors hover:border-[color:var(--color-line-strong)] hover:bg-[color:var(--color-panel-hover)]"
                      >
                        <action.icon size={14} className="mt-0.5 shrink-0 text-[color:var(--color-blue-400)]" />
                        <div className="min-w-0">
                          <p className="text-[12px] font-medium text-[color:var(--color-ink)]">{action.label}</p>
                          <p className="truncate text-[10.5px] text-[color:var(--color-muted)]">{action.note}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
                  <Link
                    href="/settings?section=security"
                    className="flex items-center justify-between rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3.5 py-2 text-[11.5px] font-medium text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
                  >
                    <span>Export records &amp; MFA</span>
                    <ArrowUpRight size={13} />
                  </Link>
                </div>
              </aside>
            ) : null}
          </div>

          {/* Bottom 3-Card Summary Strip */}
          {summaryStats ? (
            <div className="grid gap-3 md:grid-cols-3">
              <div className="spatial-window flex flex-col justify-between p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[color:var(--color-ink)]">Accounts</span>
                  <Link href="/accounts" className="inline-flex items-center gap-1 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
                    Open <ArrowUpRight size={11} />
                  </Link>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <p className="font-mono text-[24px] font-semibold text-[color:var(--color-ink)] tnum">
                    {summaryStats.accountCount}
                  </p>
                  <span className="text-[11px] text-[color:var(--color-muted)]">Prop &amp; personal ledgers</span>
                </div>
              </div>

              <div className="spatial-window flex flex-col justify-between p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[color:var(--color-ink)]">Net P&amp;L (120d)</span>
                  <Link href="/analytics" className="inline-flex items-center gap-1 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
                    Analytics <ArrowUpRight size={11} />
                  </Link>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <p className={cn('truncate font-mono text-[24px] font-semibold tnum', pnlClass(summaryStats.netPnl))}>
                    {money(summaryStats.netPnl, currency, true)}
                  </p>
                  <span className="shrink-0 text-[11px] text-[color:var(--color-muted)]">
                    {pct(summaryStats.winRate)} win · {summaryStats.wins}W/{summaryStats.losses}L
                  </span>
                </div>
              </div>

              <div className="spatial-window flex flex-col justify-between p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[color:var(--color-ink)]">Process &amp; Vault</span>
                  <Link href="/settings" className="inline-flex items-center gap-1 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]">
                    Settings <ArrowUpRight size={11} />
                  </Link>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <p className="font-mono text-[16px] font-semibold text-[color:var(--color-ink)] tnum">
                    {summaryStats.reviewsThisMonth} reviews
                  </p>
                  <span className="text-[11px] text-[color:var(--color-muted)]">{summaryStats.storageLabel}</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
