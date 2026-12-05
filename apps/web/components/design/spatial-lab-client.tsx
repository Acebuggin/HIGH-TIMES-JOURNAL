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
import { SpatialJournalOverview } from './spatial-journal-overview';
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

  // Default: silver-spatial â€” Foundable reference proportions (dominant calendar, smaller staggered cards, >=30% negative space)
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

      {viewMode === 'workspace' ? (
        <SpatialJournalOverview
          accentColor={personalization.accentColor}
          labSwitcher={
            <SpatialSegmentedControl
              ariaLabel="Lab view mode"
              value={viewMode}
              onValueChange={(v) => setViewMode(v as 'workspace' | 'lab')}
              options={[
                { value: 'workspace', label: 'Workspace' },
                { value: 'lab', label: 'Lab' },
              ]}
            />
          }
          customizerTrigger={
            <SpatialCustomizeMenu
              value={personalization}
              onChange={handlePersonalizationChange}
              onResetAll={handleResetAllPersonalization}
            />
          }
        />
      ) : (
        <>
          {/* Compact 44px OS Top Bar for Lab View */}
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
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <SpatialCustomizeMenu
                value={personalization}
                onChange={handlePersonalizationChange}
                onResetAll={handleResetAllPersonalization}
              />
            </div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <SpatialComponentLab dark={dark} onToggleDark={setDark} />
          </main>
        </>
      )}
    </div>
  );
}
