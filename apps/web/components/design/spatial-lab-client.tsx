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
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Pencil,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import './spatial-materials.css';
import { SpatialArtwork, type SpatialConcept } from './spatial-artwork';
import { SpatialWindowFrame, type SpatialWindowRect } from './spatial-window-frame';
import { SpatialComponentLab } from './spatial-component-lab';
import {
  SpatialCustomizeMenu,
  DEFAULT_PERSONALIZATION,
  type SpatialPersonalization,
} from './spatial-customize-menu';
import {
  SpatialSegmentedControl,
  ElasticLoader,
  SpatialCheckbox,
  type SpatialCheckboxState,
} from '@/components/spatial/uiverse';
import {
  AccountBalance,
  type AccountBalancePoint,
  type AccountBalanceRange,
} from '@/components/spatial/bencho/account-balance';
import { SpatialDock, SpatialDockItem } from '@/components/spatial/spatial-dock';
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

const SAVED_LAYOUTS_STORAGE_KEY = 'htt.spatialLab.savedLayouts.v1';
const PERSONALIZATION_STORAGE_KEY = 'htt.spatialLab.personalization.v1';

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

  // Default: silver-spatial — Foundable reference proportions (dominant calendar, smaller staggered cards, >=30% negative space)
  const calW = clamp(snap16(compW * 0.56), 544, 656);
  const secW = clamp(snap16(compW * 0.31), 312, 352);
  const recW = clamp(snap16(secW - 16), 296, 320);
  const gapX = clamp(snap16(compW * 0.03), 20, 32);
  const groupW = calW + gapX + secW;
  const startX = Math.max(20, Math.round((safeW - groupW) / 2));

  const calH = clamp(snap16(compH * 0.62), 416, 464);
  const recH = clamp(snap16(compH * 0.30), 208, 224);
  const perfH = clamp(snap16(compH * 0.50), 328, 368);
  const propH = clamp(snap16(compH * 0.30), 192, 208);
  const gapY = clamp(snap16(compH * 0.03), 16, 24);
  const totalH = Math.max(calH + gapY + propH, 16 + recH + gapY + perfH);
  const startY = Math.max(topReserve, Math.round((safeH - bottomReserve - totalH) / 2));

  return {
    calendar: { x: startX, y: startY, width: calW, height: calH, z: 30 },
    receipt: { x: startX + calW + gapX, y: startY + 16, width: recW, height: recH, z: 22 },
    performance: {
      x: startX + calW + gapX,
      y: startY + 16 + recH + gapY,
      width: secW,
      height: perfH,
      z: 24,
    },
    prop: {
      x: startX + 24,
      y: startY + calH + gapY,
      width: recW,
      height: propH,
      z: 20,
    },
    trade: {
      x:
        safeW >= startX + groupW + 400
          ? startX + groupW + 24
          : Math.max(24, Math.round(safeW / 2 - 192)),
      y: Math.max(topReserve, Math.round(safeH / 2 - 168)),
      width: 384,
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

function formatCompactPnl(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${sign}$${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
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

  const [viewMode, setViewMode] = React.useState<'workspace' | 'lab'>('workspace');
  const [personalization, setPersonalization] = React.useState<SpatialPersonalization>(
    DEFAULT_PERSONALIZATION,
  );
  const concept = personalization.concept;
  const dark = personalization.dark;
  const setDark = React.useCallback((nextDark: boolean | ((prev: boolean) => boolean)) => {
    setPersonalization((prev) => ({
      ...prev,
      presetId: 'custom',
      dark: typeof nextDark === 'function' ? nextDark(prev.dark) : nextDark,
    }));
  }, []);
  const [isEditingLayout, setIsEditingLayout] = React.useState<boolean>(false);
  const [savedLayouts, setSavedLayouts] = React.useState<
    Partial<Record<SpatialConcept, Record<WindowId, SpatialWindowRect>>>
  >({});
  const [layoutsLoaded, setLayoutsLoaded] = React.useState<boolean>(false);
  const [balanceRange, setBalanceRange] = React.useState<AccountBalanceRange>('30D');
  const [balanceSeries, setBalanceSeries] = React.useState<AccountBalancePoint[]>(() =>
    SYNTHETIC_EQUITY_CURVE.map((pt) => ({
      date: pt.date,
      balance: pt.equity,
    })),
  );
  const [receiptChecks, setReceiptChecks] = React.useState<Record<string, SpatialCheckboxState>>(() =>
    Object.fromEntries(SYNTHETIC_RECEIPT.steps.map((step) => [step, true])),
  );
  const [propSyncing, setPropSyncing] = React.useState<boolean>(false);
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

  // Measure stage reliably on mount, resize, & when switching back to workspace
  React.useEffect(() => {
    if (viewMode !== 'workspace') return;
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
  }, [viewMode]);

  // Load saved custom layouts & personalization after mount (hydration-safe)
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_LAYOUTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<
          Record<SpatialConcept, Record<WindowId, SpatialWindowRect>>
        >;
        if (parsed && typeof parsed === 'object') {
          setSavedLayouts(parsed);
        }
      }
      const rawPers = window.localStorage.getItem(PERSONALIZATION_STORAGE_KEY);
      if (rawPers) {
        const parsedPers = JSON.parse(rawPers) as Partial<SpatialPersonalization>;
        if (parsedPers && typeof parsedPers === 'object') {
          setPersonalization((prev) => ({ ...prev, ...parsedPers }));
        }
      }
    } catch {
      // Ignore malformed localStorage data
    } finally {
      setLayoutsLoaded(true);
    }
  }, []);

  const handlePersonalizationChange = React.useCallback((next: SpatialPersonalization) => {
    setPersonalization(next);
    try {
      window.localStorage.setItem(PERSONALIZATION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Recompute layout when concept or stage dimensions change, preserving saved custom layout
  React.useEffect(() => {
    const saved = savedLayouts[concept];
    if (saved && saved.calendar && saved.receipt && saved.performance && saved.prop && saved.trade) {
      setRects(saved);
      return;
    }
    const liveW = stageRef.current?.clientWidth || stageSize.width;
    const liveH = stageRef.current?.clientHeight || stageSize.height;
    setRects(layoutForConcept(concept, liveW, liveH));
  }, [concept, stageSize.width, stageSize.height, savedLayouts, layoutsLoaded]);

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

  const persistConceptLayout = React.useCallback(
    (targetConcept: SpatialConcept, nextRects: Record<WindowId, SpatialWindowRect>) => {
      setSavedLayouts((prev) => {
        const updated = { ...prev, [targetConcept]: nextRects };
        try {
          window.localStorage.setItem(SAVED_LAYOUTS_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // Ignore storage quota / private mode errors
        }
        return updated;
      });
    },
    [],
  );

  const handleDragEnd = React.useCallback(
    (id: string, next: { x: number; y: number }) => {
      const winId = id as WindowId;
      setRects((prev) => {
        const nextRects = {
          ...prev,
          [winId]: { ...prev[winId], x: next.x, y: next.y },
        };
        persistConceptLayout(concept, nextRects);
        return nextRects;
      });
    },
    [concept, persistConceptLayout],
  );

  const handleResizeEnd = React.useCallback(
    (id: string, next: { width: number; height: number }) => {
      const winId = id as WindowId;
      setRects((prev) => {
        const nextRects = {
          ...prev,
          [winId]: { ...prev[winId], width: next.width, height: next.height },
        };
        persistConceptLayout(concept, nextRects);
        return nextRects;
      });
    },
    [concept, persistConceptLayout],
  );

  const handleReset = React.useCallback(() => {
    setIsEditingLayout(false);
    setOpenWindows(DEFAULT_OPEN_WINDOWS);
    setFocusedId('calendar');
    setCalendarMonth('2026-12');
    setSelectedDate('2026-12-05');
    setSelectedTradeId('sl-tr-13');
    setSavedLayouts((prev) => {
      const next = { ...prev };
      delete next[concept];
      try {
        window.localStorage.setItem(SAVED_LAYOUTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    const liveW = stageRef.current?.clientWidth || stageSize.width;
    const liveH = stageRef.current?.clientHeight || stageSize.height;
    setRects(layoutForConcept(concept, liveW, liveH));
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

  const handleBalanceRefresh = React.useCallback(async () => {
    setPropSyncing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      setBalanceSeries((prev) => {
        const last = prev[prev.length - 1];
        if (!last) return prev;
        const delta = prev.length % 2 === 0 ? 45 : -25;
        return [...prev.slice(0, -1), { ...last, balance: last.balance + delta }];
      });
    } finally {
      setPropSyncing(false);
    }
  }, []);

  const handleResetAllPersonalization = React.useCallback(() => {
    handlePersonalizationChange(DEFAULT_PERSONALIZATION);
    setIsEditingLayout(false);
    setOpenWindows(DEFAULT_OPEN_WINDOWS);
    setFocusedId('calendar');
    setCalendarMonth('2026-12');
    setSelectedDate('2026-12-05');
    setSelectedTradeId('sl-tr-13');
    setSavedLayouts({});
    try {
      window.localStorage.removeItem(SAVED_LAYOUTS_STORAGE_KEY);
      window.localStorage.removeItem(PERSONALIZATION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const liveW = stageRef.current?.clientWidth || stageSize.width;
    const liveH = stageRef.current?.clientHeight || stageSize.height;
    setRects(layoutForConcept(DEFAULT_PERSONALIZATION.concept, liveW, liveH));
  }, [handlePersonalizationChange, stageSize.width, stageSize.height]);

  const isCustomized =
    personalization.presetId !== 'silver-glacier' ||
    personalization.blurPx !== DEFAULT_PERSONALIZATION.blurPx ||
    personalization.glassOpacityPct !== DEFAULT_PERSONALIZATION.glassOpacityPct ||
    personalization.cornerRadiusPx !== DEFAULT_PERSONALIZATION.cornerRadiusPx;

  return (
    <div
      className={cn(
        'spatial-lab-root relative z-0 flex min-h-screen flex-col overflow-x-hidden',
        dark && 'dark',
      )}
      data-concept={concept}
      data-dark={dark ? 'true' : 'false'}
      data-customized={isCustomized ? 'true' : 'false'}
      style={
        {
          color: dark ? '#f1f5f9' : '#0f141c',
          '--sl-user-blur': `${personalization.blurPx}px`,
          '--sl-user-glass-pct': `${personalization.glassOpacityPct}%`,
          '--sl-user-radius': `${personalization.cornerRadiusPx}px`,
          '--sl-accent': personalization.accentColor,
        } as React.CSSProperties
      }
    >
      <SpatialArtwork
        concept={concept}
        dark={dark}
        backdropTint={personalization.backdropTint}
      />

      {/* Compact 44px OS Top Bar */}
      <header
        style={{ height: 'auto' }}
        className="sl-topbar sticky top-0 z-50 flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-1.5 md:h-11 md:flex-nowrap md:px-4 md:py-0"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-current opacity-85"
            />
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase sm:hidden">
              HTT
            </span>
            <span className="hidden truncate text-[11.5px] font-semibold tracking-[0.08em] uppercase sm:inline">
              HIGH TIMES TRADINGS
            </span>
          </div>

          <SpatialSegmentedControl
            ariaLabel="Lab view mode"
            value={viewMode}
            onValueChange={(v) => setViewMode(v as 'workspace' | 'lab')}
            options={[
              { value: 'workspace', label: 'Workspace' },
              { value: 'lab', label: 'Lab' },
            ]}
          />

          {viewMode === 'workspace' ? (
            <>
              <nav
                aria-label="Open windows"
                className="hidden shrink-0 items-center gap-0.5 rounded-full border border-current/10 bg-current/[0.04] px-1.5 py-0.5 lg:flex"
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
                        'flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap transition',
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
                      <span className="whitespace-nowrap">{win.shortTitle}</span>
                    </button>
                  );
                })}
              </nav>
            </>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <SpatialCustomizeMenu
            value={personalization}
            onChange={handlePersonalizationChange}
            onResetAll={handleResetAllPersonalization}
            showEditLayout={viewMode === 'workspace' && !isCompact}
            isEditingLayout={isEditingLayout}
            onToggleEditLayout={() => setIsEditingLayout((prev) => !prev)}
          />

          {viewMode === 'workspace' ? (
            <>
              {!isCompact ? (
                <button
                  type="button"
                  onClick={() => setIsEditingLayout((prev) => !prev)}
                  aria-pressed={isEditingLayout}
                  className={cn(
                    'flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition',
                    isEditingLayout
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-current/12 bg-current/[0.04] hover:bg-current/10',
                  )}
                >
                  {isEditingLayout ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3 w-3" />
                      <span>Edit Layout</span>
                    </>
                  )}
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleReset}
                className="flex h-7 items-center gap-1 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </>
          ) : null}
        </div>
      </header>

      {viewMode === 'lab' ? (
        <main className="flex-1 overflow-y-auto">
          <SpatialComponentLab dark={dark} onToggleDark={setDark} />
        </main>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_304px]">
        {/* Spatial Window Stage */}
        <main
          ref={stageRef}
          className={cn(
            'relative min-h-[680px] lg:min-h-0',
            isCompact ? 'flex flex-col gap-3 p-4 pb-24' : 'overflow-hidden',
          )}
        >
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
                editable={isEditingLayout}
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

                  {/* Split-pane Calendar Grid + Selected Day Trades (Foundable layout) */}
                  <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row">
                    {/* 7-column calendar grid */}
                    <div className="grid min-w-0 flex-1 grid-cols-7 gap-1 text-center">
                      {WEEKDAYS.map((wd) => (
                        <div
                          key={wd}
                          className="pb-0.5 text-[10px] font-medium tracking-wide uppercase opacity-50"
                        >
                          {wd}
                        </div>
                      ))}
                      {monthCells.map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty-${idx}`} className="h-[54px]" />;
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
                            onClick={() => handleSelectDate(dateStr)}
                            className={cn(
                              'group flex h-[54px] flex-col items-stretch justify-between rounded-lg border p-1 text-left transition',
                              isSelected
                                ? 'border-rose-500/45 bg-rose-500/[0.08] shadow-xs'
                                : summary
                                  ? 'border-current/10 bg-current/[0.03] hover:border-current/20 hover:bg-current/[0.07]'
                                  : 'border-transparent hover:bg-current/[0.05]',
                            )}
                          >
                            <div className="flex items-center justify-between gap-0.5">
                              <span
                                className={cn(
                                  'flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9.5px] tabular-nums transition',
                                  isSelected
                                    ? 'bg-rose-500 font-semibold text-white'
                                    : 'font-medium opacity-80 group-hover:bg-current/10',
                                )}
                              >
                                {day}
                              </span>
                              {summary ? (
                                <span className="font-mono text-[8.5px] tabular-nums opacity-65">
                                  {summary.tradeCount}T
                                </span>
                              ) : null}
                            </div>
                            <div
                              className={cn(
                                'truncate text-center font-mono text-[9.5px] font-semibold leading-none tabular-nums',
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
                              <div className="flex items-center justify-center gap-1 font-mono text-[8px] leading-none tabular-nums opacity-75">
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {summary.wins}W
                                </span>
                                <span className="text-rose-600 dark:text-rose-400">
                                  {summary.losses}L
                                </span>
                                <span className="opacity-70">{breakevens}B</span>
                              </div>
                            ) : (
                              <div className="h-[8px]" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Day Split-Pane Trades */}
                    <div className="flex shrink-0 flex-col border-t border-current/10 pt-2 sm:w-[176px] sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                      <div className="mb-2 flex items-center justify-between text-[11px]">
                        <span className="font-medium opacity-75">
                          {selectedDate.slice(5)} · {dayTrades.length}{' '}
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
                          <span className="text-[10.5px] opacity-50">Idle</span>
                        )}
                      </div>

                      {dayTrades.length > 0 ? (
                        <div className="flex flex-col gap-1.5">
                          {dayTrades.map((trade) => {
                            const isCurrent = trade.id === selectedTradeId;
                            return (
                              <button
                                key={trade.id}
                                type="button"
                                onClick={() => handleSelectTrade(trade, true)}
                                className={cn(
                                  'flex flex-col gap-0.5 rounded-lg border px-2 py-1.5 text-left text-[11px] transition',
                                  isCurrent
                                    ? 'border-current/25 bg-current/10'
                                    : 'border-current/8 bg-current/[0.03] hover:bg-current/[0.07]',
                                )}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono font-semibold">{trade.symbol}</span>
                                  <span
                                    className={cn(
                                      'font-mono font-semibold tabular-nums',
                                      trade.netPnl >= 0
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400',
                                    )}
                                  >
                                    {formatCurrency(trade.netPnl, true)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] opacity-65">
                                  <span>{trade.direction}</span>
                                  <span>·</span>
                                  <span className="truncate">{trade.setup}</span>
                                </div>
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
                editable={isEditingLayout}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <div className="flex flex-col gap-2.5">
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

                  <div className="flex flex-col items-start gap-1.5 border-t border-current/10 pt-2">
                    {SYNTHETIC_RECEIPT.steps.map((step) => (
                      <SpatialCheckbox
                        key={step}
                        checked={receiptChecks[step] ?? true}
                        onCheckedChange={(next) =>
                          setReceiptChecks((prev) => ({ ...prev, [step]: next }))
                        }
                        label={step}
                        className="w-full text-[11px]"
                      />
                    ))}
                  </div>
                </div>
              </SpatialWindowFrame>
            ) : null}

            {openWindows.performance ? (
              <SpatialWindowFrame
                key="performance"
                id="performance"
                title="Performance Lab"
                badge="Account Balance"
                tier="secondary"
                active={focusedId === 'performance'}
                rect={rects.performance}
                compact={isCompact}
                editable={isEditingLayout}
                onFocus={focusWindow}
                onDragEnd={handleDragEnd}
                onResizeEnd={handleResizeEnd}
                onMinimize={minimizeWindow}
              >
                <AccountBalance
                  series={balanceSeries}
                  onRefresh={handleBalanceRefresh}
                  accountLabel="Apex 50K Evaluation"
                  range={balanceRange}
                  onRangeChange={setBalanceRange}
                  compact
                  className="border-0 bg-transparent p-0 shadow-none"
                />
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
                editable={isEditingLayout}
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
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${profitProgressPct}%`,
                          backgroundColor: personalization.accentColor,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-current/10 pt-2 text-[11px]">
                    <div>
                      <div className="text-[10px] opacity-60">Trailing DD Headroom</div>
                      <div className="font-mono font-semibold tabular-nums">
                        {formatCurrency(drawdownRemaining)} left
                      </div>
                    </div>
                    <ElasticLoader active={propSyncing} size="sm" label={propSyncing ? 'Syncing' : 'Synced'} />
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
                editable={isEditingLayout}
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

          {/* Centered Floating Magic UI Spatial Dock */}
          <div className="pointer-events-none fixed right-0 bottom-3.5 left-0 z-40 flex justify-center lg:right-[304px]">
            <SpatialDock ariaLabel="Application dock" className="pointer-events-auto">
              {WINDOW_METAS.map((win) => {
                const isOpen = openWindows[win.id];
                const isFocused = isOpen && focusedId === win.id;
                return (
                  <SpatialDockItem
                    key={win.id}
                    label={win.title}
                    icon={dockIcons[win.id]}
                    open={isOpen}
                    active={isFocused}
                    onClick={() => toggleFromDock(win.id)}
                  />
                );
              })}
            </SpatialDock>
          </div>
        </main>

        {/* Persistent Right Contextual Trading Inspector */}
        <aside className="sl-inspector z-30 flex flex-col gap-4 p-4 pb-24 lg:pb-4">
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
      )}
    </div>
  );
}
