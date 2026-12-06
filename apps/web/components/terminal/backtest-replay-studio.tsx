'use client';

import * as React from 'react';
import {
  CandlestickSeries,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  PriceScaleMode,
  TickMarkType,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type Logical,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  ArrowLeftRight,
  CalendarClock,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Code2,
  Columns2,
  Download,
  FolderOpen,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { GlassSelect } from '@/components/terminal/glass-select';
import {
  DrawingPropertiesBar,
  DrawingSvgOverlay,
  DrawingToolRail,
  FavoritesFloatingBar,
  type ChartAnchor,
  type ChartDrawing,
  type DragHandleTarget,
  type DrawingStyle,
  type DrawingTool,
  type ProjectedDrawing,
} from '@/components/terminal/backtest-drawing-layer';
import { BacktestMiniChart } from '@/components/terminal/backtest-mini-chart';
import {
  BacktestSettingsModal,
  DEFAULT_CHART_SETTINGS,
  type BacktestChartSettings,
} from '@/components/terminal/backtest-settings-modal';
import { BacktestDomLadder } from '@/components/terminal/backtest-dom-ladder';
import {
  BacktestTerminalDrawer,
  type TerminalAlert,
} from '@/components/terminal/backtest-terminal-drawer';
import { SessionsKillzonePrimitive, type SessionZoneData } from '@/lib/sessions-primitive';
import { evaluatePineScriptDetailed, generatePineFromPrompt, PINE_PRESETS, type PineIndicatorDef } from '@/lib/pine-runner';
import type { BacktestTimeframe, CmeSymbol, CmeSymbolInfo, OhlcvBar } from '@/lib/cme-data';
import { cn, money } from '@/lib/utils';

type OpenPosition = {
  side: 'long' | 'short';
  contracts: number;
  entryPrice: number;
  entryTime: number;
  stopPrice: number | null;
  targetPrice: number | null;
};

type PendingOrder = {
  id: string;
  side: 'long' | 'short';
  kind: 'limit' | 'stop';
  price: number;
  contracts: number;
  slPts: number;
  tpPts: number;
};

type SimTrade = {
  id: string;
  symbol: CmeSymbol;
  side: 'long' | 'short';
  contracts: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: number;
  exitTime: number;
  pnl: number;
  reason: 'manual' | 'sl' | 'tp' | 'partial';
};

type ContextMenuState = {
  x: number;
  y: number;
  price: number;
  barIndex: number | null;
};

type OverlayPill = {
  key: string;
  y: number;
  kind: 'pos' | 'sl' | 'tp' | 'order';
  side?: 'long' | 'short';
  label: string;
  sublabel?: string;
  onCancel?: () => void;
};

const TIMEFRAMES: BacktestTimeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d'];
const TF_SECONDS_MAP: Record<BacktestTimeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
};
const TICKS_PER_BAR = 6;
const FAVORITES_STORAGE_KEY = 'htt.backtest.favoriteTools.v2';
const SETTINGS_STORAGE_KEY = 'htt.backtest.chartSettings.v1';

const PROP_MODES = [
  { id: 'free', label: 'Free Practice ($50k)', startBalance: 50000, maxDd: Infinity, target: Infinity },
  { id: 'eval-25k', label: '25K Eval ($1.5k DD / $1.5k Target)', startBalance: 25000, maxDd: 1500, target: 1500 },
  { id: 'eval-50k', label: '50K Eval ($2k DD / $3k Target)', startBalance: 50000, maxDd: 2000, target: 3000 },
  { id: 'eval-100k', label: '100K Eval ($3k DD / $6k Target)', startBalance: 100000, maxDd: 3000, target: 6000 },
  { id: 'eval-150k', label: '150K Eval ($5k DD / $9k Target)', startBalance: 150000, maxDd: 5000, target: 9000 },
  { id: 'eval-300k', label: '300K Eval ($7.5k DD / $20k Target)', startBalance: 300000, maxDd: 7500, target: 20000 },
  { id: 'eval-450k', label: '450K Eval ($10k DD / $30k Target)', startBalance: 450000, maxDd: 10000, target: 30000 },
];

type SavedBacktestSession = {
  id: string;
  name: string;
  symbol: CmeSymbol;
  month: string;
  tf: BacktestTimeframe;
  cursor: number;
  propMode: string;
  trades: SimTrade[];
  netPnl: number;
  savedAt: number;
};

const SAVED_SESSIONS_KEY = 'htt.backtest.savedSessions.v1';

function computeEma(bars: OhlcvBar[], period: number): { time: UTCTimestamp; value: number }[] {
  if (bars.length === 0) return [];
  const k = 2 / (period + 1);
  let ema = bars[0]!.close;
  return bars.map((b, i) => {
    ema = i === 0 ? b.close : b.close * k + ema * (1 - k);
    return { time: b.time as UTCTimestamp, value: Number(ema.toFixed(2)) };
  });
}

function computeVwap(bars: OhlcvBar[]): { time: UTCTimestamp; value: number }[] {
  let cumPv = 0;
  let cumVol = 0;
  let currentDay = '';
  return bars.map((b) => {
    const day = new Date(b.time * 1000).toISOString().slice(0, 10);
    if (day !== currentDay) {
      currentDay = day;
      cumPv = 0;
      cumVol = 0;
    }
    const typical = (b.high + b.low + b.close) / 3;
    const vol = Math.max(1, b.volume);
    cumPv += typical * vol;
    cumVol += vol;
    return { time: b.time as UTCTimestamp, value: Number((cumPv / cumVol).toFixed(2)) };
  });
}

const NY_PARTS_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const nyPartsCache = new Map<number, { dateKey: string; mins: number }>();

function getNyParts(ts: number): { dateKey: string; mins: number } {
  const cached = nyPartsCache.get(ts);
  if (cached) return cached;
  const parts = NY_PARTS_FMT.formatToParts(new Date(ts * 1000));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const res = {
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
    mins: hour * 60 + minute,
  };
  if (nyPartsCache.size > 6000) nyPartsCache.clear();
  nyPartsCache.set(ts, res);
  return res;
}

function fmtEst(ts: number, timeZone = 'America/New_York'): string {
  return new Date(ts * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
    timeZoneName: 'short',
  });
}

function fmtEstTick(ts: number, tickType: TickMarkType, timeZone = 'America/New_York'): string {
  const d = new Date(ts * 1000);
  if (tickType === TickMarkType.DayOfMonth || tickType === TickMarkType.Month) {
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone,
    });
  }
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  });
}

function roundToTick(price: number, tickSize: number): number {
  return Number((Math.round(price / tickSize) * tickSize).toFixed(2));
}

function buildTickBar(fullBar: OhlcvBar, subTick: number): OhlcvBar {
  if (subTick >= TICKS_PER_BAR) return fullBar;
  const { time, open, high, low, close, volume } = fullBar;
  const bullish = close >= open;
  const mid = (open + close) / 2;

  const prices = bullish
    ? [open, low + (open - low) * 0.35, low, mid, high, close + (high - close) * 0.25, close]
    : [open, high - (high - open) * 0.35, high, mid, low, close - (close - low) * 0.25, close];

  const slice = prices.slice(0, subTick + 1);
  return {
    time,
    open,
    high: Math.max(...slice),
    low: Math.min(...slice),
    close: slice[slice.length - 1]!,
    volume: Math.round((volume * subTick) / TICKS_PER_BAR),
  };
}

export function BacktestReplayStudio({
  catalog,
  currency,
}: {
  catalog: { available: boolean; symbols: CmeSymbolInfo[] };
  currency: string;
}) {
  const { theme, personalization } = useTheme();
  const isDark = theme === 'midnight';
  const accentColor = personalization.accentColor;

  const [symbol, setSymbol] = React.useState<CmeSymbol>(catalog.symbols[0]?.symbol ?? 'NQ');
  const activeSymbolInfo = React.useMemo(
    () => catalog.symbols.find((s) => s.symbol === symbol) ?? catalog.symbols[0]!,
    [catalog.symbols, symbol]
  );

  const [month, setMonth] = React.useState<string>(activeSymbolInfo.months[0] ?? '2026-08');
  const [tf, setTf] = React.useState<BacktestTimeframe>('5m');
  const [bars, setBars] = React.useState<OhlcvBar[]>([]);
  const [dataSource, setDataSource] = React.useState<'cme-newdata' | 'sample'>('cme-newdata');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Layout, Fullscreen & Replay State
  const [chartLayout, setChartLayout] = React.useState<'single' | 'split' | 'grid'>('single');
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [cursor, setCursor] = React.useState<number>(120);
  const [subTick, setSubTick] = React.useState<number>(TICKS_PER_BAR);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<1 | 2 | 5 | 10>(2);
  const [replayMode, setReplayMode] = React.useState<'tick' | 'bar'>('tick');

  // Chart Settings & Modals
  const [chartSettings, setChartSettings] = React.useState<BacktestChartSettings>(DEFAULT_CHART_SETTINGS);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [indicatorsOpen, setIndicatorsOpen] = React.useState(false);
  const [jumpModalOpen, setJumpModalOpen] = React.useState(false);
  const [jumpDateInput, setJumpDateInput] = React.useState('');
  const [domLadderOpen, setDomLadderOpen] = React.useState(false);
  const [showTradeTicket, setShowTradeTicket] = React.useState(false);

  // Indicators & Drawing Tools
  const [tool, setTool] = React.useState<DrawingTool>('crosshair');
  const [favorites, setFavorites] = React.useState<DrawingTool[]>(['trendline', 'box', 'fib', 'long_rr']);
  const [magnet, setMagnet] = React.useState(false);
  const [stayInDrawingMode, setStayInDrawingMode] = React.useState(false);
  const [lockDrawings, setLockDrawings] = React.useState(false);
  const [hideDrawings, setHideDrawings] = React.useState(false);
  const [drawings, setDrawings] = React.useState<ChartDrawing[]>([]);
  const [selectedDrawingId, setSelectedDrawingId] = React.useState<string | null>(null);
  const [pendingPoints, setPendingPoints] = React.useState<ChartAnchor[]>([]);
  const [previewAnchor, setPreviewAnchor] = React.useState<ChartAnchor | null>(null);
  const [snapDot, setSnapDot] = React.useState<{ x: number; y: number } | null>(null);
  const [projectedDrawings, setProjectedDrawings] = React.useState<ProjectedDrawing[]>([]);
  const [inlineTextPrompt, setInlineTextPrompt] = React.useState<{
    mode: 'create' | 'edit';
    kind: 'text' | 'callout';
    a: ChartAnchor;
    b?: ChartAnchor;
    editId?: string;
    value: string;
  } | null>(null);

  const [pineModalOpen, setPineModalOpen] = React.useState(false);
  const [pineIndicators, setPineIndicators] = React.useState<PineIndicatorDef[]>([]);
  const [pineName, setPineName] = React.useState(PINE_PRESETS[0]!.name);
  const [pineCode, setPineCode] = React.useState(PINE_PRESETS[0]!.code);
  const [pinePrompt, setPinePrompt] = React.useState('');
  const [pineErrors, setPineErrors] = React.useState<string[]>([]);
  const [sessionsModalOpen, setSessionsModalOpen] = React.useState(false);
  const [savedSessions, setSavedSessions] = React.useState<SavedBacktestSession[]>([]);
  const [sessionNameInput, setSessionNameInput] = React.useState('');
  const pendingResumeRef = React.useRef<{ cursor: number; trades: SimTrade[] } | null>(null);
  const indicatorsWrapRef = React.useRef<HTMLDivElement | null>(null);

  const [showEma20, setShowEma20] = React.useState(true);
  const [showEma50, setShowEma50] = React.useState(false);
  const [showVwap, setShowVwap] = React.useState(true);
  const [showSessions, setShowSessions] = React.useState(true);
  const [showPdhPdl, setShowPdhPdl] = React.useState(true);
  const [showVolume, setShowVolume] = React.useState(true);
  const [showScalpBar, setShowScalpBar] = React.useState(true);

  // Paper Trading & Alerts State
  const [propMode, setPropMode] = React.useState('eval-50k');
  const [contracts, setContracts] = React.useState(2);
  const [slPts, setSlPts] = React.useState('20');
  const [tpPts, setTpPts] = React.useState('40');
  const [commissionPerSide, setCommissionPerSide] = React.useState('1.50');
  const [position, setPosition] = React.useState<OpenPosition | null>(null);
  const [pendingOrders, setPendingOrders] = React.useState<PendingOrder[]>([]);
  const [trades, setTrades] = React.useState<SimTrade[]>([]);
  const [alerts, setAlerts] = React.useState<TerminalAlert[]>([]);
  const [hoverBar, setHoverBar] = React.useState<OhlcvBar | null>(null);
  const [contextMenu, setContextMenu] = React.useState<ContextMenuState | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [overlayPills, setOverlayPills] = React.useState<OverlayPill[]>([]);

  const notify = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setFavorites(parsed);
      }
      const savedPine = localStorage.getItem('htt.backtest.pineIndicators.v1');
      if (savedPine) {
        const parsedPine = JSON.parse(savedPine);
        if (Array.isArray(parsedPine)) setPineIndicators(parsedPine);
      }
      const savedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (savedSettings) {
        setChartSettings({ ...DEFAULT_CHART_SETTINGS, ...JSON.parse(savedSettings) });
      }
      const savedSess = localStorage.getItem(SAVED_SESSIONS_KEY);
      if (savedSess) {
        const parsedSess = JSON.parse(savedSess);
        if (Array.isArray(parsedSess)) setSavedSessions(parsedSess);
      }
    } catch {
      // ignore
    }
  }, []);

  const persistSavedSessions = React.useCallback((next: SavedBacktestSession[]) => {
    setSavedSessions(next);
    try {
      localStorage.setItem(SAVED_SESSIONS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const updateChartSettings = React.useCallback((next: BacktestChartSettings) => {
    setChartSettings(next);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  // Load & persist drawings per (symbol, tf)
  const drawingsStorageKey = `htt.backtest.drawings.v1.${symbol}.${tf}`;
  const drawingsHydratedKeyRef = React.useRef<string>('');
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(drawingsStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      drawingsHydratedKeyRef.current = drawingsStorageKey;
      setDrawings(Array.isArray(parsed) ? parsed : []);
    } catch {
      drawingsHydratedKeyRef.current = drawingsStorageKey;
      setDrawings([]);
    }
    setSelectedDrawingId(null);
    setPendingPoints([]);
  }, [drawingsStorageKey]);

  React.useEffect(() => {
    if (drawingsHydratedKeyRef.current !== drawingsStorageKey) return;
    try {
      localStorage.setItem(drawingsStorageKey, JSON.stringify(drawings));
    } catch {
      // ignore
    }
  }, [drawings, drawingsStorageKey]);

  const persistPine = (next: PineIndicatorDef[]) => {
    setPineIndicators(next);
    try {
      localStorage.setItem('htt.backtest.pineIndicators.v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleFavorite = (id: DrawingTool) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  React.useEffect(() => {
    if (!activeSymbolInfo.months.includes(month)) {
      setMonth(activeSymbolInfo.months[0] ?? '2026-08');
    }
  }, [activeSymbolInfo, month]);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setPlaying(false);
    fetch(
      `/api/backtest/candles?symbol=${encodeURIComponent(symbol)}&month=${encodeURIComponent(month)}&tf=${encodeURIComponent(tf)}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load CME data');
        return (await res.json()) as {
          source: 'cme-newdata' | 'sample';
          bars: OhlcvBar[];
        };
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setBars(data.bars);
        setDataSource(data.source);
        if (pendingResumeRef.current) {
          const resume = pendingResumeRef.current;
          pendingResumeRef.current = null;
          setCursor(Math.max(10, Math.min(data.bars.length, resume.cursor)));
          setTrades(resume.trades);
        } else {
          setCursor(Math.min(120, Math.max(20, Math.floor(data.bars.length * 0.25))));
          setTrades([]);
        }
        setSubTick(TICKS_PER_BAR);
        setPosition(null);
        setPendingOrders([]);
        setPendingPoints([]);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load chart data');
        setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [symbol, month, tf]);

  const visibleBars = React.useMemo(() => {
    const slice = bars.slice(0, Math.max(1, cursor));
    if (slice.length === 0 || subTick >= TICKS_PER_BAR) return slice;
    const last = slice[slice.length - 1]!;
    return [...slice.slice(0, -1), buildTickBar(last, subTick)];
  }, [bars, cursor, subTick]);

  const currentBar = visibleBars[visibleBars.length - 1] ?? null;
  const displayBar = hoverBar ?? currentBar;
  const feeRoundTrip = (Number(commissionPerSide) || 0) * 2;

  // Previous Day High & Low (PDH / PDL)
  const pdhPdl = React.useMemo(() => {
    if (!currentBar || visibleBars.length < 2) return null;
    const curDay = getNyParts(currentBar.time).dateKey;
    let prevDay = '';
    for (let i = visibleBars.length - 1; i >= 0; i--) {
      const dk = getNyParts(visibleBars[i]!.time).dateKey;
      if (dk !== curDay) {
        prevDay = dk;
        break;
      }
    }
    if (!prevDay) return null;
    let high = -Infinity;
    let low = Infinity;
    for (const b of visibleBars) {
      if (getNyParts(b.time).dateKey === prevDay) {
        if (b.high > high) high = b.high;
        if (b.low < low) low = b.low;
      }
    }
    return Number.isFinite(high) && Number.isFinite(low) ? { high, low } : null;
  }, [visibleBars, currentBar]);

  const evaluateSingleTick = React.useCallback(
    (
      bar: OhlcvBar,
      pos: OpenPosition | null,
      orders: PendingOrder[]
    ): { nextPos: OpenPosition | null; nextOrders: PendingOrder[]; closed: SimTrade[] } => {
      const pv = activeSymbolInfo.pointValue;
      let activePos = pos;
      const remainingOrders = [...orders];
      const closed: SimTrade[] = [];

      if (!activePos && remainingOrders.length > 0) {
        const triggeredIdx = remainingOrders.findIndex((ord) =>
          ord.kind === 'limit'
            ? ord.side === 'long'
              ? bar.low <= ord.price
              : bar.high >= ord.price
            : ord.side === 'long'
              ? bar.high >= ord.price
              : bar.low <= ord.price
        );
        if (triggeredIdx >= 0) {
          const ord = remainingOrders[triggeredIdx]!;
          remainingOrders.splice(triggeredIdx, 1);
          activePos = {
            side: ord.side,
            contracts: ord.contracts,
            entryPrice: ord.price,
            entryTime: bar.time,
            stopPrice:
              ord.slPts > 0
                ? ord.side === 'long'
                  ? ord.price - ord.slPts
                  : ord.price + ord.slPts
                : null,
            targetPrice:
              ord.tpPts > 0
                ? ord.side === 'long'
                  ? ord.price + ord.tpPts
                  : ord.price - ord.tpPts
                : null,
          };
        }
      }

      if (activePos) {
        const fees = feeRoundTrip * activePos.contracts;
        if (activePos.side === 'long') {
          if (activePos.stopPrice != null && bar.low <= activePos.stopPrice) {
            closed.push({
              id: `${Date.now()}-${Math.random()}`,
              symbol,
              side: 'long',
              contracts: activePos.contracts,
              entryPrice: activePos.entryPrice,
              exitPrice: activePos.stopPrice,
              entryTime: activePos.entryTime,
              exitTime: bar.time,
              pnl: (activePos.stopPrice - activePos.entryPrice) * pv * activePos.contracts - fees,
              reason: 'sl',
            });
            activePos = null;
          } else if (activePos.targetPrice != null && bar.high >= activePos.targetPrice) {
            closed.push({
              id: `${Date.now()}-${Math.random()}`,
              symbol,
              side: 'long',
              contracts: activePos.contracts,
              entryPrice: activePos.entryPrice,
              exitPrice: activePos.targetPrice,
              entryTime: activePos.entryTime,
              exitTime: bar.time,
              pnl: (activePos.targetPrice - activePos.entryPrice) * pv * activePos.contracts - fees,
              reason: 'tp',
            });
            activePos = null;
          }
        } else {
          if (activePos.stopPrice != null && bar.high >= activePos.stopPrice) {
            closed.push({
              id: `${Date.now()}-${Math.random()}`,
              symbol,
              side: 'short',
              contracts: activePos.contracts,
              entryPrice: activePos.entryPrice,
              exitPrice: activePos.stopPrice,
              entryTime: activePos.entryTime,
              exitTime: bar.time,
              pnl: (activePos.entryPrice - activePos.stopPrice) * pv * activePos.contracts - fees,
              reason: 'sl',
            });
            activePos = null;
          } else if (activePos.targetPrice != null && bar.low <= activePos.targetPrice) {
            closed.push({
              id: `${Date.now()}-${Math.random()}`,
              symbol,
              side: 'short',
              contracts: activePos.contracts,
              entryPrice: activePos.entryPrice,
              exitPrice: activePos.targetPrice,
              entryTime: activePos.entryTime,
              exitTime: bar.time,
              pnl: (activePos.entryPrice - activePos.targetPrice) * pv * activePos.contracts - fees,
              reason: 'tp',
            });
            activePos = null;
          }
        }
      }

      return { nextPos: activePos, nextOrders: remainingOrders, closed };
    },
    [activeSymbolInfo.pointValue, feeRoundTrip, symbol]
  );

  const advanceSubTick = React.useCallback(() => {
    let nextCursor = cursor;
    let nextTick = replayMode === 'bar' ? TICKS_PER_BAR + 1 : subTick + 1;
    if (nextTick > TICKS_PER_BAR) {
      if (cursor >= bars.length) {
        setPlaying(false);
        return;
      }
      nextCursor = cursor + 1;
      nextTick = replayMode === 'bar' ? TICKS_PER_BAR : 1;
    }
    const rawBar = bars[nextCursor - 1];
    if (!rawBar) {
      setPlaying(false);
      return;
    }
    const forming = buildTickBar(rawBar, nextTick);
    const res = evaluateSingleTick(forming, position, pendingOrders);
    setCursor(nextCursor);
    setSubTick(nextTick);
    setPosition(res.nextPos);
    setPendingOrders(res.nextOrders);
    if (res.closed.length > 0) setTrades((t) => [...res.closed, ...t]);

    // Evaluate active price alerts
    setAlerts((prevAlerts) => {
      let changed = false;
      const updated = prevAlerts.map((a) => {
        if (a.triggered) return a;
        const hit = a.condition === 'above' ? forming.high >= a.price : forming.low <= a.price;
        if (hit) {
          changed = true;
          notifyRef.current(`Alert triggered: ${symbol} ${a.condition} ${a.price.toFixed(2)}`);
          return { ...a, triggered: true };
        }
        return a;
      });
      return changed ? updated : prevAlerts;
    });
  }, [bars, cursor, subTick, replayMode, position, pendingOrders, evaluateSingleTick, symbol]);

  const stepBars = React.useCallback(
    (count: number) => {
      const prev = cursor;
      const next = Math.min(bars.length, prev + count);
      if (next <= prev) {
        setPlaying(false);
        return;
      }
      let activePos = position;
      let remainingOrders = [...pendingOrders];
      const newlyClosed: SimTrade[] = [];

      for (let i = prev; i < next; i++) {
        const bar = bars[i];
        if (!bar) break;
        const res = evaluateSingleTick(bar, activePos, remainingOrders);
        activePos = res.nextPos;
        remainingOrders = res.nextOrders;
        if (res.closed.length > 0) newlyClosed.push(...res.closed);
      }

      setCursor(next);
      setSubTick(TICKS_PER_BAR);
      setPosition(activePos);
      setPendingOrders(remainingOrders);
      if (newlyClosed.length > 0) setTrades((t) => [...newlyClosed, ...t]);
      if (next >= bars.length) setPlaying(false);
    },
    [bars, cursor, position, pendingOrders, evaluateSingleTick]
  );

  const stepBack = React.useCallback(
    (count: number) => {
      setPlaying(false);
      setCursor((prev) => Math.max(10, prev - count));
      setSubTick(TICKS_PER_BAR);
    },
    []
  );

  const jumpToBar = React.useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(10, Math.min(bars.length, targetIdx));
      setPlaying(false);
      setCursor(clamped);
      setSubTick(TICKS_PER_BAR);
      window.setTimeout(() => {
        chartRef.current?.timeScale().scrollToRealTime();
      }, 20);
    },
    [bars.length]
  );

  React.useEffect(() => {
    if (!playing) return;
    const intervalMs = speed === 1 ? 180 : speed === 2 ? 105 : speed === 5 ? 55 : 28;
    const id = window.setInterval(() => advanceSubTick(), intervalMs);
    return () => window.clearInterval(id);
  }, [playing, speed, advanceSubTick]);

  const ctrlPressedRef = React.useRef(false);

  React.useEffect(() => {
    const onCtrlChange = (e: KeyboardEvent) => {
      ctrlPressedRef.current = e.ctrlKey || e.metaKey;
    };
    const onBlur = () => {
      ctrlPressedRef.current = false;
    };
    window.addEventListener('keydown', onCtrlChange);
    window.addEventListener('keyup', onCtrlChange);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onCtrlChange);
      window.removeEventListener('keyup', onCtrlChange);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inlineTextPrompt) setInlineTextPrompt(null);
        else if (settingsOpen) setSettingsOpen(false);
        else if (sessionsModalOpen) setSessionsModalOpen(false);
        else if (jumpModalOpen) setJumpModalOpen(false);
        else if (pineModalOpen) setPineModalOpen(false);
        else if (indicatorsOpen) setIndicatorsOpen(false);
        else if (contextMenu) setContextMenu(null);
        else if (pendingPoints.length > 0) {
          setPendingPoints([]);
          setPreviewAnchor(null);
        } else if (selectedDrawingId) {
          setSelectedDrawingId(null);
        } else if (isFullscreen) setIsFullscreen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setDrawings((prev) => prev.slice(0, -1));
        setSelectedDrawingId(null);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId) {
        e.preventDefault();
        setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawingId));
        setSelectedDrawingId(null);
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepBars(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepBack(1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsFullscreen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    stepBars,
    stepBack,
    contextMenu,
    pendingPoints.length,
    isFullscreen,
    selectedDrawingId,
    inlineTextPrompt,
    settingsOpen,
    sessionsModalOpen,
    jumpModalOpen,
    pineModalOpen,
    indicatorsOpen,
  ]);

  React.useEffect(() => {
    if (!indicatorsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (indicatorsWrapRef.current && !indicatorsWrapRef.current.contains(e.target as Node)) {
        setIndicatorsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [indicatorsOpen]);

  React.useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [contextMenu]);

  // Chart refs
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const candleSeriesRef = React.useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = React.useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = React.useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = React.useRef<ISeriesApi<'Line'> | null>(null);
  const vwapSeriesRef = React.useRef<ISeriesApi<'Line'> | null>(null);
  const markersPluginRef = React.useRef<ReturnType<typeof createSeriesMarkers<Time>> | null>(null);
  const sessionsPrimitiveRef = React.useRef<SessionsKillzonePrimitive | null>(null);
  const pineSeriesRefs = React.useRef<ISeriesApi<'Line'>[]>([]);
  const priceLinesRef = React.useRef<IPriceLine[]>([]);
  const lastDatasetKeyRef = React.useRef<string>('');
  const lastLoadedCountRef = React.useRef<number>(0);

  const toolRef = React.useRef(tool);
  toolRef.current = tool;
  const tickSizeRef = React.useRef(activeSymbolInfo.tickSize);
  tickSizeRef.current = activeSymbolInfo.tickSize;
  const magnetRef = React.useRef(magnet);
  magnetRef.current = magnet;
  const stayInDrawingModeRef = React.useRef(stayInDrawingMode);
  stayInDrawingModeRef.current = stayInDrawingMode;
  const lockDrawingsRef = React.useRef(lockDrawings);
  lockDrawingsRef.current = lockDrawings;
  const visibleBarsRef = React.useRef(visibleBars);
  visibleBarsRef.current = visibleBars;
  const pendingPointsRef = React.useRef(pendingPoints);
  pendingPointsRef.current = pendingPoints;
  const notifyRef = React.useRef(notify);
  notifyRef.current = notify;
  const recomputeOverlayPillsRef = React.useRef<() => void>(() => {});
  const dragHandleRef = React.useRef<{ id: string; target: DragHandleTarget; startY: number; startPrice: number; startLogical: number } | null>(null);
  const brushPointsRef = React.useRef<ChartAnchor[]>([]);
  const brushActiveRef = React.useRef(false);

  const recomputeOverlays = React.useCallback(() => {
    const chart = chartRef.current;
    const cs = candleSeriesRef.current;
    const el = containerRef.current;
    if (!chart || !cs || !el) {
      setProjectedDrawings([]);
      return;
    }
    const ts = chart.timeScale();
    const vr = ts.getVisibleLogicalRange();
    const priceScaleW = chart.priceScale('right').width();
    const plotWidth = Math.max(100, el.clientWidth - priceScaleW);

    const logicalToX = (logicalIdx: number): number | null => {
      const exact = ts.logicalToCoordinate(logicalIdx as Logical);
      if (exact != null) return Math.min(plotWidth, exact);
      if (!vr) return null;
      if (logicalIdx < vr.from) return 0;
      if (logicalIdx > vr.to) return plotWidth;
      return ((logicalIdx - vr.from) / Math.max(1, vr.to - vr.from)) * plotWidth;
    };

    const allDrawings: ChartDrawing[] = [...drawings];
    if (
      pendingPoints.length > 0 &&
      previewAnchor &&
      tool !== 'crosshair' &&
      tool !== 'hline' &&
      tool !== 'vline' &&
      tool !== 'text' &&
      tool !== 'cut' &&
      tool !== 'brush'
    ) {
      if (tool === 'abcd') {
        allDrawings.push({ id: '__preview__', kind: 'abcd', points: [...pendingPoints, previewAnchor] });
      } else if (tool === 'callout') {
        allDrawings.push({ id: '__preview__', kind: 'callout', a: pendingPoints[0]!, b: previewAnchor, label: 'Callout' });
      } else {
        allDrawings.push({ id: '__preview__', kind: tool, a: pendingPoints[0]!, b: previewAnchor });
      }
    }
    if (brushActiveRef.current && brushPointsRef.current.length >= 2) {
      allDrawings.push({ id: '__preview__', kind: 'brush', points: brushPointsRef.current });
    }

    const out: ProjectedDrawing[] = [];
    for (const d of allDrawings) {
      const styleProps: DrawingStyle = {
        color: d.color,
        strokeWidth: d.strokeWidth,
        cornerRadius: d.cornerRadius,
        showMidline: d.showMidline,
        locked: d.locked,
      };
      if (d.kind === 'hline') {
        const y1 = cs.priceToCoordinate(d.price);
        if (y1 == null) continue;
        out.push({
          ...styleProps,
          id: d.id,
          kind: 'hline',
          x1: 0,
          y1,
          x2: plotWidth,
          y2: y1,
          price1: d.price,
          price2: d.price,
          logical1: 0,
          logical2: 0,
        });
        continue;
      }
      if (d.kind === 'vline') {
        const x1 = ts.logicalToCoordinate(d.logical as Logical);
        if (x1 == null || x1 > plotWidth) continue;
        out.push({
          ...styleProps,
          id: d.id,
          kind: 'vline',
          x1,
          y1: 0,
          x2: x1,
          y2: 0,
          price1: 0,
          price2: 0,
          logical1: d.logical,
          logical2: d.logical,
        });
        continue;
      }
      if (d.kind === 'text') {
        const x1 = ts.logicalToCoordinate(d.a.logical as Logical);
        const y1 = cs.priceToCoordinate(d.a.price);
        if (x1 == null || y1 == null || x1 > plotWidth) continue;
        out.push({
          ...styleProps,
          id: d.id,
          kind: 'text',
          x1,
          y1,
          x2: x1,
          y2: y1,
          price1: d.a.price,
          price2: d.a.price,
          logical1: d.a.logical,
          logical2: d.a.logical,
          label: d.label,
        });
        continue;
      }
      if (d.kind === 'abcd' || d.kind === 'brush') {
        const pts: { x: number; y: number; price: number }[] = [];
        for (const p of d.points) {
          const x = logicalToX(p.logical);
          const y = cs.priceToCoordinate(p.price);
          if (x != null && y != null) pts.push({ x, y, price: p.price });
        }
        if (pts.length >= 2) {
          out.push({
            ...styleProps,
            id: d.id,
            kind: d.kind,
            x1: pts[0]!.x,
            y1: pts[0]!.y,
            x2: pts[pts.length - 1]!.x,
            y2: pts[pts.length - 1]!.y,
            price1: pts[0]!.price,
            price2: pts[pts.length - 1]!.price,
            logical1: d.points[0]!.logical,
            logical2: d.points[d.points.length - 1]!.logical,
            pts,
          });
        }
        continue;
      }

      const x1 = logicalToX(d.a.logical);
      const y1 = cs.priceToCoordinate(d.a.price);
      const x2 = logicalToX(d.b.logical);
      const y2 = cs.priceToCoordinate(d.b.price);
      if (x1 == null || y1 == null || x2 == null || y2 == null) continue;
      const slPrice = (d.kind === 'long_rr' || d.kind === 'short_rr') ? d.slPrice : undefined;
      const slY = slPrice != null ? (cs.priceToCoordinate(slPrice) ?? undefined) : undefined;
      out.push({
        ...styleProps,
        id: d.id,
        kind: d.kind,
        x1,
        y1,
        x2,
        y2,
        price1: d.a.price,
        price2: d.b.price,
        logical1: d.a.logical,
        logical2: d.b.logical,
        slPrice,
        slY,
        label: d.kind === 'callout' ? d.label : undefined,
      });
    }
    setProjectedDrawings(out);
    recomputeOverlayPillsRef.current();
  }, [drawings, pendingPoints, previewAnchor, tool]);

  // Update synchronous canvas SessionsKillzonePrimitive whenever visibleBars or showSessions changes
  React.useEffect(() => {
    const prim = sessionsPrimitiveRef.current;
    if (!prim) return;
    if (!showSessions || visibleBars.length === 0) {
      prim.setZones([]);
      return;
    }
    const grouped = new Map<string, SessionZoneData>();
    for (let i = 0; i < visibleBars.length; i++) {
      const b = visibleBars[i]!;
      const { dateKey, mins } = getNyParts(b.time);
      let sName: 'Tokyo' | 'London' | 'New York' | null = null;
      let sessionKeyDay = dateKey;
      if (mins >= 19 * 60 || mins < 2 * 60) {
        sName = 'Tokyo';
        if (mins < 2 * 60 && i > 0) {
          const prevDay = getNyParts(visibleBars[Math.max(0, i - 1)]!.time);
          if (prevDay.mins >= 19 * 60) sessionKeyDay = prevDay.dateKey;
        }
      } else if (mins >= 3 * 60 && mins < 8 * 60) {
        sName = 'London';
      } else if (mins >= 9 * 60 + 30 && mins < 16 * 60) {
        sName = 'New York';
      }
      if (!sName) continue;
      const key = `${sessionKeyDay}:${sName}`;
      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, { name: sName, startIdx: i, endIdx: i, high: b.high, low: b.low });
      } else {
        existing.endIdx = i;
        if (b.high > existing.high) existing.high = b.high;
        if (b.low < existing.low) existing.low = b.low;
      }
    }
    prim.setZones(Array.from(grouped.values()));
  }, [visibleBars, showSessions]);

  const syncRafRef = React.useRef<number>(0);
  const lastHoverTimeRef = React.useRef<number | null>(null);
  const lastPreviewRef = React.useRef<{ logical: number; price: number } | null>(null);
  const lastSnapRef = React.useRef<{ x: number; y: number } | null>(null);

  const scheduleOverlaySync = React.useCallback(() => {
    if (syncRafRef.current) return;
    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = 0;
      recomputeOverlaysRef.current();
    });
  }, []);

  const recomputeOverlaysRef = React.useRef(recomputeOverlays);
  recomputeOverlaysRef.current = recomputeOverlays;
  const projectedDrawingsRef = React.useRef(projectedDrawings);
  projectedDrawingsRef.current = projectedDrawings;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const getChartHeight = () => {
      if (!isFullscreen) return 560;
      const parentH = el.parentElement?.clientHeight ?? 0;
      return parentH > 120 ? parentH : Math.max(320, window.innerHeight - 165);
    };

    const chart = createChart(el, {
      width: el.clientWidth,
      height: getChartHeight(),
      layout: {
        background: { color: 'transparent' },
        textColor: isDark ? '#cbd5e1' : '#334155',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11,
      },
      localization: {
        timeFormatter: (time: Time) =>
          typeof time === 'number' ? fmtEst(time, chartSettings.timezone) : String(time),
      },
      grid: {
        vertLines: {
          visible: chartSettings.showGrid,
          color: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)',
        },
        horzLines: {
          visible: chartSettings.showGrid,
          color: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)',
        },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        mode:
          chartSettings.scaleMode === 'log'
            ? PriceScaleMode.Logarithmic
            : chartSettings.scaleMode === 'percentage'
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
        borderColor: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.14)',
      },
      timeScale: {
        borderColor: isDark ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.14)',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType) =>
          typeof time === 'number' ? fmtEstTick(time, tickMarkType, chartSettings.timezone) : String(time),
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: chartSettings.upColor,
      downColor: chartSettings.downColor,
      borderUpColor: chartSettings.upColor,
      borderDownColor: chartSettings.downColor,
      wickUpColor: chartSettings.upColor,
      wickDownColor: chartSettings.downColor,
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      visible: false,
      scaleMargins: { top: 0.84, bottom: 0 },
    });

    const ema20Series = chart.addSeries(LineSeries, {
      color: '#38bdf8',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ema50Series = chart.addSeries(LineSeries, {
      color: '#f59e0b',
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const vwapSeries = chart.addSeries(LineSeries, {
      color: '#a855f7',
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const markersPlugin = createSeriesMarkers(candleSeries, []);
    const sessionsPrimitive = new SessionsKillzonePrimitive();
    candleSeries.attachPrimitive(sessionsPrimitive);
    sessionsPrimitiveRef.current = sessionsPrimitive;

    chart.subscribeCrosshairMove((param) => {
      if (!param.point) {
        if (lastSnapRef.current) {
          lastSnapRef.current = null;
          setSnapDot(null);
        }
        if (lastPreviewRef.current) {
          lastPreviewRef.current = null;
          setPreviewAnchor(null);
        }
      } else {
        const logical = chart.timeScale().coordinateToLogical(param.point.x);
        const rawPrice = candleSeries.coordinateToPrice(param.point.y);
        if (logical != null && rawPrice != null) {
          const idx = Math.max(0, Math.min(visibleBarsRef.current.length - 1, Math.round(logical)));
          let snapped = roundToTick(rawPrice, tickSizeRef.current);
          const useMagnet = magnetRef.current || ctrlPressedRef.current;
          if (useMagnet && visibleBarsRef.current[idx]) {
            const b = visibleBarsRef.current[idx]!;
            const candidates = [b.open, b.high, b.low, b.close];
            snapped = candidates.reduce((best, c) =>
              Math.abs(c - rawPrice) < Math.abs(best - rawPrice) ? c : best
            );
            const sx = chart.timeScale().logicalToCoordinate(idx as Logical);
            const sy = candleSeries.priceToCoordinate(snapped);
            if (sx != null && sy != null) {
              if (!lastSnapRef.current || Math.abs(lastSnapRef.current.x - sx) > 0.5 || Math.abs(lastSnapRef.current.y - sy) > 0.5) {
                lastSnapRef.current = { x: sx, y: sy };
                setSnapDot({ x: sx, y: sy });
              }
            } else if (lastSnapRef.current) {
              lastSnapRef.current = null;
              setSnapDot(null);
            }
          } else if (lastSnapRef.current) {
            lastSnapRef.current = null;
            setSnapDot(null);
          }

          if (pendingPointsRef.current.length > 0) {
            if (!lastPreviewRef.current || lastPreviewRef.current.logical !== idx || lastPreviewRef.current.price !== snapped) {
              lastPreviewRef.current = { logical: idx, price: snapped };
              setPreviewAnchor({ logical: idx, price: snapped });
            }
          } else if (lastPreviewRef.current) {
            lastPreviewRef.current = null;
            setPreviewAnchor(null);
          }
        }
      }

      if (!param.time) {
        if (lastHoverTimeRef.current !== null) {
          lastHoverTimeRef.current = null;
          setHoverBar(null);
        }
        return;
      }
      if (typeof param.time === 'number' && lastHoverTimeRef.current !== param.time) {
        const data = param.seriesData.get(candleSeries) as
          | { open: number; high: number; low: number; close: number }
          | undefined;
        if (data) {
          lastHoverTimeRef.current = param.time;
          const matched = visibleBarsRef.current.find((b) => b.time === param.time);
          setHoverBar({
            time: param.time,
            open: data.open,
            high: data.high,
            low: data.low,
            close: data.close,
            volume: matched?.volume ?? 0,
          });
        }
      }
    });

    const resolveAnchor = (px: number, py: number, forceMagnet = false): ChartAnchor | null => {
      const logical = chart.timeScale().coordinateToLogical(px);
      const rawPrice = candleSeries.coordinateToPrice(py);
      if (logical == null || rawPrice == null) return null;
      const idx = Math.max(0, Math.min(visibleBarsRef.current.length - 1, Math.round(logical)));
      let snapped = roundToTick(rawPrice, tickSizeRef.current);
      const useMagnet = forceMagnet || magnetRef.current || ctrlPressedRef.current;
      if (useMagnet && visibleBarsRef.current[idx]) {
        const b = visibleBarsRef.current[idx]!;
        const candidates = [b.open, b.high, b.low, b.close];
        snapped = candidates.reduce((best, c) =>
          Math.abs(c - rawPrice) < Math.abs(best - rawPrice) ? c : best
        );
      }
      return { logical: idx, price: snapped };
    };

    chart.subscribeClick((param) => {
      if (!param.point) return;
      const activeTool = toolRef.current;
      if (activeTool === 'crosshair') {
        const px = param.point.x;
        const py = param.point.y;
        const distToSeg = (x1: number, y1: number, x2: number, y2: number) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
          return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };
        const hit = projectedDrawingsRef.current.find((d) => {
          if (d.id === '__preview__') return false;
          if (d.kind === 'hline') return Math.abs(py - d.y1) <= 8;
          if (d.kind === 'vline') return Math.abs(px - d.x1) <= 8;
          if (d.kind === 'text') return Math.abs(px - d.x1) <= 65 && Math.abs(py - d.y1) <= 20;
          if (d.kind === 'callout') {
            return distToSeg(d.x1, d.y1, d.x2, d.y2) <= 10 || (Math.abs(px - d.x2) <= 75 && Math.abs(py - d.y2) <= 22);
          }
          if (d.kind === 'box' || d.kind === 'measure' || d.kind === 'price_range' || d.kind === 'long_rr' || d.kind === 'short_rr') {
            const left = Math.min(d.x1, d.x2) - 8;
            const right = Math.max(d.x1, d.x2, left + 110) + 8;
            const top = Math.min(d.y1, d.y2, d.slY ?? d.y1) - 8;
            const bottom = Math.max(d.y1, d.y2, d.slY ?? d.y2) + 8;
            return px >= left && px <= right && py >= top && py <= bottom;
          }
          if (d.kind === 'abcd' || d.kind === 'brush') {
            const pts = d.pts ?? [];
            for (let i = 0; i < pts.length - 1; i++) {
              if (distToSeg(pts[i]!.x, pts[i]!.y, pts[i + 1]!.x, pts[i + 1]!.y) <= 10) return true;
            }
            return false;
          }
          if (d.kind === 'trendline' || d.kind === 'ray' || d.kind === 'extended_line' || d.kind === 'arrow' || d.kind === 'fib') {
            return distToSeg(d.x1, d.y1, d.x2, d.y2) <= 10;
          }
          return false;
        });
        setSelectedDrawingId(hit ? hit.id : null);
        return;
      }

      const srcEv = param.sourceEvent as MouseEvent | undefined;
      const anchor = resolveAnchor(param.point.x, param.point.y, Boolean(srcEv?.ctrlKey || srcEv?.metaKey));
      if (!anchor) return;
      const finishTool = () => {
        if (!stayInDrawingModeRef.current) setTool('crosshair');
      };

      if (activeTool === 'hline') {
        setDrawings((prev) => [...prev, { id: `${Date.now()}`, kind: 'hline', price: anchor.price }]);
        finishTool();
        return;
      }

      if (activeTool === 'vline') {
        setDrawings((prev) => [...prev, { id: `${Date.now()}`, kind: 'vline', logical: anchor.logical }]);
        finishTool();
        return;
      }

      if (activeTool === 'text') {
        setInlineTextPrompt({ mode: 'create', kind: 'text', a: anchor, value: 'Key Level' });
        finishTool();
        return;
      }

      if (activeTool === 'cut') {
        const logical = chart.timeScale().coordinateToLogical(param.point.x);
        const jumpIdx = Math.max(10, Math.round(logical ?? anchor.logical) + 1);
        setPlaying(false);
        setCursor(jumpIdx);
        setSubTick(TICKS_PER_BAR);
        window.setTimeout(() => chart.timeScale().scrollToRealTime(), 20);
        setTool('crosshair');
        return;
      }

      if (activeTool === 'brush') return;

      const pts = pendingPointsRef.current;
      if (activeTool === 'abcd') {
        const nextPts = [...pts, anchor];
        if (nextPts.length < 4) {
          setPendingPoints(nextPts);
          notifyRef.current(`ABCD point ${['A', 'B', 'C'][nextPts.length - 1]} set (${nextPts.length}/4)`);
        } else {
          setDrawings((prev) => [...prev, { id: `${Date.now()}`, kind: 'abcd', points: nextPts }]);
          setPendingPoints([]);
          finishTool();
        }
        return;
      }

      if (pts.length === 0) {
        setPendingPoints([anchor]);
        setPreviewAnchor(anchor);
        notifyRef.current(`First point set @ ${anchor.price.toFixed(2)} — click second point`);
      } else {
        if (activeTool === 'callout') {
          setInlineTextPrompt({ mode: 'create', kind: 'callout', a: pts[0]!, b: anchor, value: 'Callout Note' });
        } else {
          setDrawings((prev) => [
            ...prev,
            { id: `${Date.now()}`, kind: activeTool, a: pts[0]!, b: anchor },
          ]);
        }
        setPendingPoints([]);
        setPreviewAnchor(null);
        finishTool();
      }
    });

    // Keep overlays locked + support drag-to-draw, brush sketching, and handle dragging
    let dragging = false;
    let dragDrawOrigin: { startX: number; startY: number; anchor: ChartAnchor; moved: boolean } | null = null;
    const DRAG_DRAW_TOOLS = new Set<DrawingTool>([
      'trendline',
      'ray',
      'extended_line',
      'box',
      'arrow',
      'fib',
      'long_rr',
      'short_rr',
      'measure',
      'price_range',
      'callout',
    ]);

    const onDown = (ev: PointerEvent) => {
      dragging = true;
      const rect = el.getBoundingClientRect();
      const lx = ev.clientX - rect.left;
      const ly = ev.clientY - rect.top;
      const activeTool = toolRef.current;

      if (activeTool === 'brush') {
        const a = resolveAnchor(lx, ly, ev.ctrlKey || ev.metaKey);
        if (a) {
          brushActiveRef.current = true;
          brushPointsRef.current = [a];
          chart.applyOptions({ handleScroll: false });
          scheduleOverlaySync();
        }
        return;
      }

      if (DRAG_DRAW_TOOLS.has(activeTool) && pendingPointsRef.current.length === 0) {
        const a = resolveAnchor(lx, ly, ev.ctrlKey || ev.metaKey);
        if (a) {
          dragDrawOrigin = { startX: lx, startY: ly, anchor: a, moved: false };
        }
      }
    };

    const onMove = (ev: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const lx = ev.clientX - rect.left;
      const ly = ev.clientY - rect.top;

      if (dragHandleRef.current && !lockDrawingsRef.current) {
        const dh = dragHandleRef.current;
        const a = resolveAnchor(lx, ly, ev.ctrlKey || ev.metaKey);
        if (a) {
          setDrawings((prev) =>
            prev.map((d) => {
              if (d.id !== dh.id || d.locked) return d;
              if (d.kind === 'hline') return { ...d, price: a.price };
              if (d.kind === 'vline') return { ...d, logical: a.logical };
              if (d.kind === 'text' && dh.target.type === 'a') return { ...d, a };
              if ((d.kind === 'long_rr' || d.kind === 'short_rr') && dh.target.type === 'sl') {
                return { ...d, slPrice: a.price };
              }
              if (d.kind === 'abcd' && dh.target.type === 'point') {
                const nextPts = [...d.points];
                nextPts[dh.target.index] = a;
                return { ...d, points: nextPts };
              }
              if ('a' in d && 'b' in d) {
                if (dh.target.type === 'a') return { ...d, a };
                if (dh.target.type === 'b') return { ...d, b: a };
              }
              return d;
            })
          );
        }
        return;
      }

      if (brushActiveRef.current) {
        const a = resolveAnchor(lx, ly, false);
        if (a) {
          const last = brushPointsRef.current[brushPointsRef.current.length - 1];
          if (!last || last.logical !== a.logical || Math.abs(last.price - a.price) >= tickSizeRef.current) {
            brushPointsRef.current.push(a);
            scheduleOverlaySync();
          }
        }
        return;
      }

      if (dragDrawOrigin) {
        const dist = Math.hypot(lx - dragDrawOrigin.startX, ly - dragDrawOrigin.startY);
        if (dist > 8) {
          if (!dragDrawOrigin.moved) {
            dragDrawOrigin.moved = true;
            chart.applyOptions({ handleScroll: false });
            setPendingPoints([dragDrawOrigin.anchor]);
          }
          const b = resolveAnchor(lx, ly, ev.ctrlKey || ev.metaKey);
          if (b) {
            lastPreviewRef.current = b;
            setPreviewAnchor(b);
          }
        }
        return;
      }

      if (dragging) scheduleOverlaySync();
    };

    const onUp = (ev: PointerEvent) => {
      dragging = false;
      if (dragHandleRef.current) {
        dragHandleRef.current = null;
        chart.applyOptions({ handleScroll: true });
      }
      if (brushActiveRef.current) {
        brushActiveRef.current = false;
        chart.applyOptions({ handleScroll: true });
        if (brushPointsRef.current.length >= 2) {
          const pts = [...brushPointsRef.current];
          setDrawings((prev) => [...prev, { id: `${Date.now()}`, kind: 'brush', points: pts }]);
          if (!stayInDrawingModeRef.current) setTool('crosshair');
        }
        brushPointsRef.current = [];
      }
      if (dragDrawOrigin) {
        const origin = dragDrawOrigin;
        dragDrawOrigin = null;
        if (origin.moved) {
          chart.applyOptions({ handleScroll: true });
          const rect = el.getBoundingClientRect();
          const b = resolveAnchor(ev.clientX - rect.left, ev.clientY - rect.top, ev.ctrlKey || ev.metaKey);
          const activeTool = toolRef.current;
          if (b && DRAG_DRAW_TOOLS.has(activeTool)) {
            if (activeTool === 'callout') {
              setInlineTextPrompt({ mode: 'create', kind: 'callout', a: origin.anchor, b, value: 'Callout Note' });
            } else {
              const kind = activeTool as Exclude<
                Extract<ChartDrawing, { a: ChartAnchor; b: ChartAnchor }>['kind'],
                'callout'
              >;
              setDrawings((prev) => [
                ...prev,
                { id: `${Date.now()}`, kind, a: origin.anchor, b },
              ]);
            }
            setPendingPoints([]);
            setPreviewAnchor(null);
            if (!stayInDrawingModeRef.current) setTool('crosshair');
          }
        }
      }
      scheduleOverlaySync();
    };
    const onWheel = () => scheduleOverlaySync();
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: true });

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0) {
        chart.applyOptions({ width: el.clientWidth, height: getChartHeight() });
        recomputeOverlaysRef.current();
      }
    });
    ro.observe(el.parentElement ?? el);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    vwapSeriesRef.current = vwapSeries;
    markersPluginRef.current = markersPlugin;
    lastDatasetKeyRef.current = '';

    return () => {
      if (syncRafRef.current) {
        cancelAnimationFrame(syncRafRef.current);
        syncRafRef.current = 0;
      }
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
      pineSeriesRefs.current = [];
      sessionsPrimitiveRef.current = null;
      chart.remove();
      chartRef.current = null;
    };
  }, [isDark, isFullscreen]);

  // Apply Chart Settings dynamically without recreating chart
  React.useEffect(() => {
    const chart = chartRef.current;
    const cs = candleSeriesRef.current;
    if (!chart || !cs) return;
    chart.applyOptions({
      layout: {
        background: { color: chartSettings.bgColor || 'transparent' },
      },
      localization: {
        timeFormatter: (time: Time) =>
          typeof time === 'number' ? fmtEst(time, chartSettings.timezone) : String(time),
      },
      grid: {
        vertLines: { visible: chartSettings.showVertGrid ?? chartSettings.showGrid },
        horzLines: { visible: chartSettings.showHorzGrid ?? chartSettings.showGrid },
      },
      rightPriceScale: {
        mode:
          chartSettings.scaleMode === 'log'
            ? PriceScaleMode.Logarithmic
            : chartSettings.scaleMode === 'percentage'
              ? PriceScaleMode.Percentage
              : PriceScaleMode.Normal,
      },
      timeScale: {
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType) =>
          typeof time === 'number' ? fmtEstTick(time, tickMarkType, chartSettings.timezone) : String(time),
      },
    });
    cs.applyOptions({
      upColor: chartSettings.upColor,
      downColor: chartSettings.downColor,
      borderUpColor: chartSettings.borderUpColor ?? chartSettings.upColor,
      borderDownColor: chartSettings.borderDownColor ?? chartSettings.downColor,
      wickUpColor: chartSettings.wickUpColor ?? chartSettings.upColor,
      wickDownColor: chartSettings.wickDownColor ?? chartSettings.downColor,
    });
  }, [chartSettings, isDark, isFullscreen]);

  React.useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const handler = () => recomputeOverlays();
    chart.timeScale().subscribeVisibleLogicalRangeChange(handler);
    recomputeOverlays();
    return () => {
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handler);
    };
  }, [recomputeOverlays]);

  // Incremental chart updates
  React.useEffect(() => {
    const cs = candleSeriesRef.current;
    const vs = volumeSeriesRef.current;
    const e20 = ema20SeriesRef.current;
    const e50 = ema50SeriesRef.current;
    const vw = vwapSeriesRef.current;
    if (!cs || !vs || !e20 || !e50 || !vw || visibleBars.length === 0) return;

    const dsKey = `${symbol}:${month}:${tf}:${showVolume}:${showEma20}:${showEma50}:${showVwap}:${isFullscreen}`;
    const prevCount = lastLoadedCountRef.current;
    const canIncremental =
      lastDatasetKeyRef.current === dsKey &&
      (visibleBars.length === prevCount || visibleBars.length === prevCount + 1);

    if (canIncremental) {
      const last = visibleBars[visibleBars.length - 1]!;
      cs.update({
        time: last.time as UTCTimestamp,
        open: last.open,
        high: last.high,
        low: last.low,
        close: last.close,
      });
      if (showVolume) {
        vs.update({
          time: last.time as UTCTimestamp,
          value: last.volume,
          color: last.close >= last.open ? 'rgba(16,185,129,0.28)' : 'rgba(244,63,94,0.28)',
        });
      }
    } else {
      cs.setData(
        visibleBars.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        }))
      );
      vs.setData(
        showVolume
          ? visibleBars.map((b) => ({
              time: b.time as UTCTimestamp,
              value: b.volume,
              color: b.close >= b.open ? 'rgba(16,185,129,0.28)' : 'rgba(244,63,94,0.28)',
            }))
          : []
      );
      e20.setData(showEma20 ? computeEma(visibleBars, 20) : []);
      e50.setData(showEma50 ? computeEma(visibleBars, 50) : []);
      vw.setData(showVwap ? computeVwap(visibleBars) : []);
    }

    lastDatasetKeyRef.current = dsKey;
    lastLoadedCountRef.current = visibleBars.length;
  }, [visibleBars, symbol, month, tf, showVolume, showEma20, showEma50, showVwap, isFullscreen]);

  const pineHlinesRef = React.useRef<{ title: string; price: number; color: string; lineStyle: 'solid' | 'dashed' | 'dotted' }[]>([]);

  // Render custom Pine Script indicator plots directly onto the chart
  React.useEffect(() => {
    const chart = chartRef.current;
    if (!chart || visibleBars.length === 0) return;

    for (const s of pineSeriesRefs.current) {
      try {
        chart.removeSeries(s);
      } catch {
        // ignore
      }
    }
    pineSeriesRefs.current = [];
    pineHlinesRef.current = [];

    const allErrors: string[] = [];
    for (const ind of pineIndicators) {
      if (!ind.enabled) continue;
      const res = evaluatePineScriptDetailed(ind.code, visibleBars);
      if (res.errors.length > 0) allErrors.push(...res.errors);
      if (res.hlines.length > 0) pineHlinesRef.current.push(...res.hlines);
      for (const p of res.plots) {
        if (p.values.length === 0) continue;
        const series = chart.addSeries(LineSeries, {
          color: p.color,
          lineWidth: p.lineWidth as 1 | 2 | 3 | 4,
          priceLineVisible: false,
          lastValueVisible: true,
          title: p.title,
        });
        series.setData(p.values.map((v) => ({ time: v.time as UTCTimestamp, value: v.value })));
        pineSeriesRefs.current.push(series);
      }
    }
    const nextErrs = allErrors.slice(0, 4);
    setPineErrors((prev) =>
      prev.length === nextErrs.length && prev.every((e, i) => e === nextErrs[i]) ? prev : nextErrs
    );
  }, [pineIndicators, visibleBars, isFullscreen]);

  // Price lines + PDH/PDL + markers
  React.useEffect(() => {
    const cs = candleSeriesRef.current;
    const mp = markersPluginRef.current;
    if (!cs) return;

    for (const pl of priceLinesRef.current) {
      cs.removePriceLine(pl);
    }
    priceLinesRef.current = [];

    if (showPdhPdl && pdhPdl) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: pdhPdl.high,
          color: '#10b981',
          lineWidth: 1,
          lineStyle: 1,
          axisLabelVisible: true,
          title: 'PDH',
        }),
        cs.createPriceLine({
          price: pdhPdl.low,
          color: '#f43f5e',
          lineWidth: 1,
          lineStyle: 1,
          axisLabelVisible: true,
          title: 'PDL',
        })
      );
    }

    for (const hl of pineHlinesRef.current) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: hl.price,
          color: hl.color,
          lineWidth: 1,
          lineStyle: hl.lineStyle === 'solid' ? 0 : hl.lineStyle === 'dotted' ? 3 : 2,
          axisLabelVisible: true,
          title: hl.title,
        })
      );
    }

    for (const al of alerts) {
      if (al.triggered) continue;
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: al.price,
          color: '#f59e0b',
          lineWidth: 1,
          lineStyle: 3,
          axisLabelVisible: true,
          title: 'ALERT',
        })
      );
    }

    for (const ord of pendingOrders) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: ord.price,
          color: ord.side === 'long' ? '#0ea5e9' : '#f97316',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: '',
        })
      );
    }

    if (position) {
      priceLinesRef.current.push(
        cs.createPriceLine({
          price: position.entryPrice,
          color: position.side === 'long' ? '#10b981' : '#f43f5e',
          lineWidth: 2,
          lineStyle: 0,
          axisLabelVisible: true,
          title: '',
        })
      );
      if (position.stopPrice != null) {
        priceLinesRef.current.push(
          cs.createPriceLine({
            price: position.stopPrice,
            color: '#ef4444',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: '',
          })
        );
      }
      if (position.targetPrice != null) {
        priceLinesRef.current.push(
          cs.createPriceLine({
            price: position.targetPrice,
            color: '#22c55e',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: '',
          })
        );
      }
    }

    if (mp) {
      const markers: SeriesMarker<Time>[] = [];
      for (const t of trades) {
        markers.push({
          time: t.entryTime as UTCTimestamp,
          position: t.side === 'long' ? 'belowBar' : 'aboveBar',
          color: t.side === 'long' ? '#10b981' : '#f43f5e',
          shape: t.side === 'long' ? 'arrowUp' : 'arrowDown',
          text: `${t.side === 'long' ? 'B' : 'S'}${t.contracts}`,
        });
        markers.push({
          time: t.exitTime as UTCTimestamp,
          position: t.side === 'long' ? 'aboveBar' : 'belowBar',
          color: t.pnl >= 0 ? '#10b981' : '#f43f5e',
          shape: 'circle',
          text: `${t.pnl >= 0 ? '+' : ''}$${Math.round(t.pnl)}`,
        });
      }
      if (position) {
        markers.push({
          time: position.entryTime as UTCTimestamp,
          position: position.side === 'long' ? 'belowBar' : 'aboveBar',
          color: position.side === 'long' ? '#10b981' : '#f43f5e',
          shape: position.side === 'long' ? 'arrowUp' : 'arrowDown',
          text: `${position.side === 'long' ? 'B' : 'S'}${position.contracts}`,
        });
      }
      markers.sort((a, b) => Number(a.time) - Number(b.time));
      mp.setMarkers(markers);
    }
  }, [drawings, hideDrawings, showPdhPdl, pdhPdl, pendingOrders, position, trades, alerts]);

  // Paper Execution Handlers
  const flattenPosition = React.useCallback(
    (overridePrice?: number) => {
      if (!position || !currentBar) return;
      const exitPrice = overridePrice ?? currentBar.close;
      const pv = activeSymbolInfo.pointValue;
      const diff =
        position.side === 'long'
          ? exitPrice - position.entryPrice
          : position.entryPrice - exitPrice;
      const pnl = diff * pv * position.contracts - feeRoundTrip * position.contracts;
      setTrades((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          symbol,
          side: position.side,
          contracts: position.contracts,
          entryPrice: position.entryPrice,
          exitPrice,
          entryTime: position.entryTime,
          exitTime: currentBar.time,
          pnl,
          reason: 'manual',
        },
        ...prev,
      ]);
      setPosition(null);
    },
    [position, currentBar, activeSymbolInfo.pointValue, feeRoundTrip, symbol]
  );

  const propBustedRef = React.useRef(false);

  const openMarketOrder = React.useCallback(
    (side: 'long' | 'short', customBracket?: { slPrice?: number | null; tpPrice?: number | null }) => {
      if (!currentBar) return;
      if (propBustedRef.current) {
        notify('Prop Eval Max Drawdown breached — click Reset Replay to restart.');
        return;
      }
      const qty = Math.max(1, contracts);
      const halfSpread = (chartSettings.spreadTicks * activeSymbolInfo.tickSize) / 2;
      const slip = chartSettings.slippageTicks * activeSymbolInfo.tickSize;
      const fillPrice = roundToTick(
        side === 'long' ? currentBar.close + halfSpread + slip : currentBar.close - halfSpread - slip,
        activeSymbolInfo.tickSize
      );

      if (position && position.side === side && !customBracket) {
        const totalQty = position.contracts + qty;
        const avgEntry = roundToTick(
          (position.entryPrice * position.contracts + fillPrice * qty) / totalQty,
          activeSymbolInfo.tickSize
        );
        setPosition({
          ...position,
          contracts: totalQty,
          entryPrice: avgEntry,
        });
        notify(`Scaled in ${side.toUpperCase()} +${qty} (Avg ${avgEntry.toFixed(2)})`);
        return;
      }

      const sl = Number(slPts);
      const tp = Number(tpPts);
      const stopPrice =
        customBracket?.slPrice !== undefined
          ? customBracket.slPrice
          : Number.isFinite(sl) && sl > 0
            ? side === 'long'
              ? fillPrice - sl
              : fillPrice + sl
            : null;
      const targetPrice =
        customBracket?.tpPrice !== undefined
          ? customBracket.tpPrice
          : Number.isFinite(tp) && tp > 0
            ? side === 'long'
              ? fillPrice + tp
              : fillPrice - tp
            : null;

      if (position) {
        flattenPosition(fillPrice);
      }
      setPosition({
        side,
        contracts: qty,
        entryPrice: fillPrice,
        entryTime: currentBar.time,
        stopPrice,
        targetPrice,
      });
      notify(`Filled ${side.toUpperCase()} ${qty} ${symbol} @ ${fillPrice.toFixed(2)}`);
    },
    [
      currentBar,
      slPts,
      tpPts,
      position,
      contracts,
      symbol,
      flattenPosition,
      notify,
      chartSettings.spreadTicks,
      chartSettings.slippageTicks,
      activeSymbolInfo.tickSize,
    ]
  );

  const placePendingOrder = (side: 'long' | 'short', price: number) => {
    if (!currentBar) return;
    if (propBustedRef.current) {
      notify('Prop Eval Max Drawdown breached — click Reset Replay to restart.');
      return;
    }
    const kind: 'limit' | 'stop' =
      side === 'long'
        ? price <= currentBar.close
          ? 'limit'
          : 'stop'
        : price >= currentBar.close
          ? 'limit'
          : 'stop';
    setPendingOrders((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        side,
        kind,
        price,
        contracts: Math.max(1, contracts),
        slPts: Number(slPts) || 0,
        tpPts: Number(tpPts) || 0,
      },
    ]);
    notify(`Placed ${side.toUpperCase()} ${kind.toUpperCase()} @ ${price.toFixed(2)}`);
  };

  const closePartialHalf = () => {
    if (!position || !currentBar || position.contracts < 2) {
      flattenPosition();
      return;
    }
    const closeQty = Math.floor(position.contracts / 2);
    const keepQty = position.contracts - closeQty;
    const pv = activeSymbolInfo.pointValue;
    const diff =
      position.side === 'long'
        ? currentBar.close - position.entryPrice
        : position.entryPrice - currentBar.close;
    const pnl = diff * pv * closeQty - feeRoundTrip * closeQty;
    setTrades((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        symbol,
        side: position.side,
        contracts: closeQty,
        entryPrice: position.entryPrice,
        exitPrice: currentBar.close,
        entryTime: position.entryTime,
        exitTime: currentBar.time,
        pnl,
        reason: 'partial',
      },
      ...prev,
    ]);
    setPosition({ ...position, contracts: keepQty });
    notify(`Closed 50% (${closeQty} ${symbol})`);
  };

  const moveSlToBreakeven = () => {
    if (!position) return;
    setPosition({ ...position, stopPrice: position.entryPrice });
    notify(`Moved Stop Loss to BE (${position.entryPrice.toFixed(2)})`);
  };

  const unrealizedPnl = React.useMemo(() => {
    if (!position || !currentBar) return 0;
    const diff =
      position.side === 'long'
        ? currentBar.close - position.entryPrice
        : position.entryPrice - currentBar.close;
    return diff * activeSymbolInfo.pointValue * position.contracts;
  }, [position, currentBar, activeSymbolInfo.pointValue]);

  const startOrderPillDrag = React.useCallback(
    (target: { kind: 'sl' | 'tp' } | { kind: 'order'; id: string }, e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const el = containerRef.current;
      const cs = candleSeriesRef.current;
      const chart = chartRef.current;
      if (!el || !cs || !chart) return;

      chart.applyOptions({ handleScroll: false, handleScale: false });

      const onMove = (ev: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const localY = Math.max(4, Math.min(rect.height - 4, ev.clientY - rect.top));
        const rawPrice = cs.coordinateToPrice(localY);
        if (rawPrice == null || !Number.isFinite(rawPrice)) return;
        const snapped = roundToTick(rawPrice, activeSymbolInfo.tickSize);

        if (target.kind === 'sl') {
          setPosition((p) => (p ? { ...p, stopPrice: snapped } : null));
        } else if (target.kind === 'tp') {
          setPosition((p) => (p ? { ...p, targetPrice: snapped } : null));
        } else if (target.kind === 'order') {
          const orderId = target.id;
          setPendingOrders((prev) =>
            prev.map((o) => {
              if (o.id !== orderId) return o;
              const nextKind: 'limit' | 'stop' =
                currentBar
                  ? o.side === 'long'
                    ? snapped <= currentBar.close
                      ? 'limit'
                      : 'stop'
                    : snapped >= currentBar.close
                      ? 'limit'
                      : 'stop'
                  : o.kind;
              return { ...o, price: snapped, kind: nextKind };
            })
          );
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        chart.applyOptions({ handleScroll: true, handleScale: true });
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [activeSymbolInfo.tickSize, currentBar]
  );

  const recomputeOverlayPills = React.useCallback(() => {
    const cs = candleSeriesRef.current;
    const el = containerRef.current;
    if (!cs || !el) {
      setOverlayPills([]);
      return;
    }
    const maxH = Math.max(120, el.clientHeight - 24);
    const nextPills: OverlayPill[] = [];
    const clampY = (y: number | null) =>
      y != null && y >= 8 && y <= maxH ? y : null;

    if (position) {
      const y = clampY(cs.priceToCoordinate(position.entryPrice));
      if (y != null) {
        nextPills.push({
          key: 'pos',
          y,
          kind: 'pos',
          side: position.side,
          label: `${position.side === 'long' ? '+' : '-'}${position.contracts}`,
          sublabel: money(unrealizedPnl, currency, true),
          onCancel: () => flattenPosition(),
        });
      }
      if (position.stopPrice != null) {
        const ySl = clampY(cs.priceToCoordinate(position.stopPrice));
        if (ySl != null) {
          const slDiff =
            position.side === 'long'
              ? position.stopPrice - position.entryPrice
              : position.entryPrice - position.stopPrice;
          const slUsd = slDiff * activeSymbolInfo.pointValue * position.contracts;
          nextPills.push({
            key: 'sl',
            y: ySl,
            kind: 'sl',
            label: `SL ${position.stopPrice.toFixed(2)}`,
            sublabel: `${money(slUsd, currency, true)} (${slDiff >= 0 ? '+' : ''}${slDiff.toFixed(2)} pts)`,
            onCancel: () => setPosition((p) => (p ? { ...p, stopPrice: null } : null)),
          });
        }
      }
      if (position.targetPrice != null) {
        const yTp = clampY(cs.priceToCoordinate(position.targetPrice));
        if (yTp != null) {
          const tpDiff =
            position.side === 'long'
              ? position.targetPrice - position.entryPrice
              : position.entryPrice - position.targetPrice;
          const tpUsd = tpDiff * activeSymbolInfo.pointValue * position.contracts;
          nextPills.push({
            key: 'tp',
            y: yTp,
            kind: 'tp',
            label: `TP ${position.targetPrice.toFixed(2)}`,
            sublabel: `${money(tpUsd, currency, true)} (${tpDiff >= 0 ? '+' : ''}${tpDiff.toFixed(2)} pts)`,
            onCancel: () => setPosition((p) => (p ? { ...p, targetPrice: null } : null)),
          });
        }
      }
    }

    for (const ord of pendingOrders) {
      const yOrd = clampY(cs.priceToCoordinate(ord.price));
      if (yOrd != null) {
        nextPills.push({
          key: `ord-${ord.id}`,
          y: yOrd,
          kind: 'order',
          side: ord.side,
          label: `${ord.side === 'long' ? 'BUY' : 'SELL'} ${ord.kind.toUpperCase()} ${ord.contracts}`,
          sublabel: ord.price.toFixed(2),
          onCancel: () => setPendingOrders((prev) => prev.filter((o) => o.id !== ord.id)),
        });
      }
    }
    setOverlayPills(nextPills);
  }, [position, pendingOrders, unrealizedPnl, currency, flattenPosition, activeSymbolInfo.pointValue]);

  recomputeOverlayPillsRef.current = recomputeOverlayPills;

  React.useEffect(() => {
    recomputeOverlayPills();
  }, [recomputeOverlayPills, visibleBars, isFullscreen]);

  const handleChartContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    const cs = candleSeriesRef.current;
    const chart = chartRef.current;
    if (!el || !cs || !chart) return;

    const rect = el.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const rawPrice = cs.coordinateToPrice(localY);
    if (rawPrice == null || !Number.isFinite(rawPrice)) return;

    const price = roundToTick(rawPrice, activeSymbolInfo.tickSize);
    const logical = chart.timeScale().coordinateToLogical(localX);
    const barIndex =
      logical != null ? Math.max(10, Math.min(bars.length, Math.round(logical) + 1)) : null;

    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 245),
      y: Math.min(e.clientY, window.innerHeight - 310),
      price,
      barIndex,
    });
  };

  const sessionStats = React.useMemo(() => {
    const realized = trades.reduce((acc, t) => acc + t.pnl, 0);
    const wins = trades.filter((t) => t.pnl > 0).length;
    const grossWin = trades.filter((t) => t.pnl > 0).reduce((a, t) => a + t.pnl, 0);
    const grossLoss = Math.abs(trades.filter((t) => t.pnl < 0).reduce((a, t) => a + t.pnl, 0));
    const pf = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0;
    const winRate = trades.length > 0 ? Math.round((wins / trades.length) * 100) : 0;
    let equity = 0;
    let peak = 0;
    let maxDd = 0;
    for (const t of [...trades].reverse()) {
      equity += t.pnl;
      if (equity > peak) peak = equity;
      if (peak - equity > maxDd) maxDd = peak - equity;
    }
    return { realized, wins, winRate, pf, maxDd };
  }, [trades]);

  const activeProp = PROP_MODES.find((p) => p.id === propMode) ?? PROP_MODES[0]!;
  const accountBalance = activeProp.startBalance + sessionStats.realized;
  const accountEquity = accountBalance + unrealizedPnl;
  const ddRemaining = Number.isFinite(activeProp.maxDd)
    ? Math.max(0, activeProp.maxDd - sessionStats.maxDd)
    : null;
  const propBusted = Number.isFinite(activeProp.maxDd) && sessionStats.maxDd >= activeProp.maxDd;
  propBustedRef.current = propBusted;
  const propPassed =
    Number.isFinite(activeProp.target) &&
    sessionStats.realized + unrealizedPnl >= activeProp.target &&
    !propBusted;

  const captureSnapshot = React.useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    try {
      const canvas = chart.takeScreenshot();
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `chart-${symbol}-${tf}-${Date.now()}.png`;
      a.click();
      notify('Chart snapshot saved as PNG');
    } catch {
      notify('Snapshot unavailable while chart is loading');
    }
  }, [symbol, tf, notify]);

  const barCountdown = React.useMemo(() => {
    const tfSec = TF_SECONDS_MAP[tf] ?? 300;
    const remTicks = Math.max(0, TICKS_PER_BAR - subTick);
    const remSec = Math.round((remTicks / TICKS_PER_BAR) * tfSec);
    const m = Math.floor(remSec / 60);
    const s = remSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, [tf, subTick]);

  const exportSessionCsv = () => {
    if (trades.length === 0) return;
    const header = 'Symbol,Side,Contracts,EntryPrice,ExitPrice,EntryTime,ExitTime,PnL,ExitReason';
    const lines = trades.map((t) =>
      [
        t.symbol,
        t.side,
        t.contracts,
        t.entryPrice,
        t.exitPrice,
        new Date(t.entryTime * 1000).toISOString(),
        new Date(t.exitTime * 1000).toISOString(),
        t.pnl.toFixed(2),
        t.reason,
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backtest-${symbol}-${month}-${tf}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const studioRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = React.useCallback(async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (studioRef.current && studioRef.current.requestFullscreen && !document.fullscreenElement) {
          await studioRef.current.requestFullscreen();
        }
      } catch {
        // Fallback to CSS fixed inset-0 fullscreen
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  }, [isFullscreen]);

  const secondarySymbol: CmeSymbol = symbol === 'ES' || symbol === 'MES' ? 'NQ' : 'ES';
  const bidPrice = currentBar ? currentBar.close - activeSymbolInfo.tickSize : 0;
  const askPrice = currentBar ? currentBar.close + activeSymbolInfo.tickSize : 0;

  return (
    <div
      ref={studioRef}
      className={cn(
        'space-y-2',
        isFullscreen &&
          'fixed inset-0 z-[200] flex h-screen w-screen flex-col gap-1.5 space-y-0 overflow-hidden bg-[color:var(--color-canvas)] p-2'
      )}
    >
      {/* Compact TradingView Top Toolbar */}
      <div className="sl-win-secondary flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <GlassSelect
            ariaLabel="Backtest Symbol"
            value={symbol}
            onChange={(val) => setSymbol(val as CmeSymbol)}
            options={catalog.symbols.map((s) => ({
              value: s.symbol,
              label: `${s.symbol} ($${s.pointValue}/pt)`,
            }))}
          />
          <GlassSelect
            ariaLabel="Backtest Month"
            value={month}
            onChange={setMonth}
            options={activeSymbolInfo.months.map((m) => ({ value: m, label: m }))}
          />
          <div className="flex items-center gap-0.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-0.5">
            {TIMEFRAMES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTf(t)}
                style={tf === t ? { backgroundColor: accentColor } : undefined}
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase transition',
                  tf === t ? 'text-white' : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Compact Indicators + Pine Dropdown */}
          <div ref={indicatorsWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setIndicatorsOpen((v) => !v)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[11px] font-semibold text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
            >
              <Code2 className="h-3.5 w-3.5 text-sky-500" />
              <span>Indicators</span>
              <span className="rounded-full bg-current/10 px-1.5 text-[9.5px]">
                {[showSessions, showPdhPdl, showEma20, showEma50, showVwap, showVolume].filter(Boolean).length +
                  pineIndicators.filter((p) => p.enabled).length}
              </span>
            </button>

            {indicatorsOpen ? (
              <div
                className={cn(
                  'sl-popover absolute top-8 left-0 z-[240] w-60 rounded-2xl border border-[color:var(--color-line)] p-2 text-[11.5px] shadow-2xl backdrop-blur-xl',
                  isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
                )}
              >
                <div className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-[color:var(--color-muted)]">
                  Chart Overlays
                </div>
                <div className="space-y-0.5">
                  {[
                    { label: 'Sessions (Tokyo / LDN / NY)', active: showSessions, toggle: () => setShowSessions((v) => !v) },
                    { label: 'PDH / PDL Levels', active: showPdhPdl, toggle: () => setShowPdhPdl((v) => !v) },
                    { label: 'EMA 20', active: showEma20, toggle: () => setShowEma20((v) => !v) },
                    { label: 'EMA 50', active: showEma50, toggle: () => setShowEma50((v) => !v) },
                    { label: 'VWAP (Session Reset)', active: showVwap, toggle: () => setShowVwap((v) => !v) },
                    { label: 'Volume Histogram', active: showVolume, toggle: () => setShowVolume((v) => !v) },
                    { label: 'Scalp DOM Bar', active: showScalpBar, toggle: () => setShowScalpBar((v) => !v) },
                  ].map((ind) => (
                    <button
                      key={ind.label}
                      type="button"
                      onClick={ind.toggle}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
                    >
                      <span>{ind.label}</span>
                      <span
                        className={cn(
                          'h-2.5 w-2.5 rounded-full',
                          ind.active ? 'bg-emerald-500' : 'bg-slate-400/40'
                        )}
                      />
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 border-t border-[color:var(--color-line-soft)] pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIndicatorsOpen(false);
                      setPineModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-sky-500/10 px-2.5 py-1.5 font-semibold text-sky-500 hover:bg-sky-500/20"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="h-3.5 w-3.5" /> Pine Script Studio…
                    </span>
                    <span>{pineIndicators.filter((p) => p.enabled).length}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Replay Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-0.5">
            <button
              type="button"
              aria-label="Reset replay"
              title="Reset replay to start"
              onClick={() => {
                setPlaying(false);
                setCursor(Math.min(60, bars.length));
                setSubTick(TICKS_PER_BAR);
                setPosition(null);
                setPendingOrders([]);
                setTrades([]);
              }}
              className="grid h-6 w-6 place-items-center rounded-full hover:bg-current/10"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Step -5 bars"
              onClick={() => stepBack(5)}
              className="inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold hover:bg-current/10"
            >
              <ChevronsLeft className="h-3 w-3" /> -5
            </button>
            <button
              type="button"
              title="Step -1 bar (Left Arrow)"
              onClick={() => stepBack(1)}
              className="inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-semibold hover:bg-current/10"
            >
              <ChevronLeft className="h-3 w-3" /> -1
            </button>
            <button
              type="button"
              aria-label={playing ? 'Pause replay' : 'Play replay'}
              title="Play / Pause live replay (Space)"
              onClick={() => setPlaying((p) => !p)}
              style={{ backgroundColor: accentColor }}
              className="grid h-6 w-6 place-items-center rounded-full text-white"
            >
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              title="Step +1 bar (Right Arrow)"
              onClick={() => stepBars(1)}
              className="inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[10.5px] font-semibold hover:bg-current/10"
            >
              +1 <ChevronRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Step +5 bars"
              onClick={() => stepBars(5)}
              className="inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[10.5px] font-semibold hover:bg-current/10"
            >
              +5 <ChevronsRight className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            title="Toggle Tick-by-Tick vs Bar-by-Bar replay"
            onClick={() => setReplayMode((m) => (m === 'tick' ? 'bar' : 'tick'))}
            className="h-7 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2 text-[10px] font-semibold uppercase hover:bg-[color:var(--color-panel-hover)]"
          >
            {replayMode === 'tick' ? 'Tick' : 'Bar'}
          </button>

          <button
            type="button"
            title="Jump to Date or Session Open"
            onClick={() => setJumpModalOpen(true)}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2 text-[10.5px] font-semibold hover:bg-[color:var(--color-panel-hover)]"
          >
            <CalendarClock className="h-3 w-3" />
            <span>Go To</span>
          </button>

          <GlassSelect
            ariaLabel="Replay speed"
            value={String(speed)}
            onChange={(v) => setSpeed(Number(v) as 1 | 2 | 5 | 10)}
            options={[
              { value: '1', label: '1x' },
              { value: '2', label: '2x' },
              { value: '5', label: '5x' },
              { value: '10', label: '10x' },
            ]}
          />
        </div>

        {/* Layout, DOM Ladder, Snapshot, Settings, Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-0.5">
            {[
              { id: 'single', label: '1 Chart', icon: Square },
              { id: 'split', label: '2 Split', icon: Columns2 },
              { id: 'grid', label: '3 Grid', icon: LayoutGrid },
            ].map((l) => {
              const Icon = l.icon;
              const active = chartLayout === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  title={l.label}
                  aria-label={l.label}
                  onClick={() => setChartLayout(l.id as 'single' | 'split' | 'grid')}
                  style={active ? { backgroundColor: accentColor, color: '#ffffff' } : undefined}
                  className={cn(
                    'inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium transition',
                    active
                      ? 'shadow-sm'
                      : 'text-[color:var(--color-muted)] hover:bg-current/10 hover:text-[color:var(--color-ink)]'
                  )}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden 2xl:inline">{l.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSessionsModalOpen(true)}
            title="Save or Resume Backtest Sessions"
            aria-label="Backtest Sessions"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2 text-[10.5px] font-semibold text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <FolderOpen className="h-3 w-3 text-sky-500" />
            <span className="hidden lg:inline">Sessions</span>
            {savedSessions.length > 0 ? (
              <span className="rounded-full bg-current/10 px-1 text-[9.5px]">{savedSessions.length}</span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setDomLadderOpen((v) => !v)}
            title="Toggle Vertical DOM Price Ladder"
            aria-label="Toggle DOM Ladder"
            style={domLadderOpen ? { backgroundColor: accentColor, color: '#ffffff' } : undefined}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2 text-[10.5px] font-semibold text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <Layers className="h-3 w-3" />
            <span className="hidden lg:inline">Ladder</span>
          </button>

          {!isFullscreen ? (
            <button
              type="button"
              onClick={() => setShowTradeTicket((v) => !v)}
              title="Toggle Order Ticket & Prop Risk Panel"
              aria-label="Toggle Trade Panel"
              style={showTradeTicket ? { backgroundColor: accentColor, color: '#ffffff' } : undefined}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[10.5px] font-bold text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
            >
              <span>Trade</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={captureSnapshot}
            title="Download Chart PNG Snapshot"
            aria-label="Chart snapshot"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Chart & Candle Settings"
            aria-label="Chart settings"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen chart'}
            title={isFullscreen ? 'Exit full screen (Esc / F)' : 'Full screen chart (F)'}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[10.5px] font-semibold text-[color:var(--color-ink)] transition hover:bg-[color:var(--color-panel-hover)]"
          >
            {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit' : 'Full Screen'}</span>
          </button>
        </div>
      </div>

      {/* Slim Account Balance Strip */}
      <div className="sl-win-secondary flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-1 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            <span className="mr-1 font-sans text-[10px] uppercase opacity-60">Bal</span>
            <strong className="tabular-nums text-[color:var(--color-ink)]">{money(accountBalance, currency)}</strong>
          </span>
          <span>
            <span className="mr-1 font-sans text-[10px] uppercase opacity-60">Eq</span>
            <strong className={cn('tabular-nums', accountEquity >= activeProp.startBalance ? 'text-emerald-500' : 'text-rose-500')}>
              {money(accountEquity, currency)}
            </strong>
          </span>
          <span>
            <span className="mr-1 font-sans text-[10px] uppercase opacity-60">P&amp;L</span>
            <strong className={cn('tabular-nums', sessionStats.realized >= 0 ? 'text-emerald-500' : 'text-rose-500')}>
              {money(sessionStats.realized, currency, true)}
            </strong>
          </span>
          {ddRemaining != null ? (
            <span>
              <span className="mr-1 font-sans text-[10px] uppercase opacity-60">DD</span>
              <strong className={cn('tabular-nums', ddRemaining < 400 ? 'text-rose-500' : 'text-[color:var(--color-ink)]')}>
                {money(ddRemaining, currency)}
              </strong>
            </span>
          ) : null}
          <span>
            <span className="mr-1 font-sans text-[10px] uppercase opacity-60">Win/PF</span>
            <strong className="tabular-nums">
              {sessionStats.winRate}% · {sessionStats.pf.toFixed(2)}
            </strong>
          </span>
        </div>

        <span className="text-[10px] opacity-65">
          {dataSource === 'cme-newdata' ? 'CME Parquet Live' : 'Sample Pack'} · Bar {cursor}/{bars.length}
        </span>
      </div>

      {/* Main Chart Grid + Optional Order Ticket */}
      <div
        className={cn(
          'grid grid-cols-1 gap-4',
          isFullscreen
            ? 'min-h-0 flex-1 grid-cols-1'
            : showTradeTicket
              ? 'xl:grid-cols-[minmax(0,1fr)_330px]'
              : 'grid-cols-1'
        )}
      >
        <div
          className={cn(
            'grid gap-3',
            isFullscreen && 'min-h-0 flex-1',
            chartLayout === 'single' ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]'
          )}
        >
          {/* Primary Chart (+ optional DOM Ladder) */}
          <div className="flex min-h-0 gap-3">
            <div className="sl-win-primary sl-win-active relative flex min-h-0 flex-1 overflow-hidden rounded-2xl p-2 sm:p-3">
              <DrawingToolRail
                tool={tool}
                setTool={(t) => {
                  setTool(t);
                  setPendingPoints([]);
                }}
                favorites={favorites}
                toggleFavorite={toggleFavorite}
                magnet={magnet}
                setMagnet={setMagnet}
                stayInDrawingMode={stayInDrawingMode}
                setStayInDrawingMode={setStayInDrawingMode}
                lockDrawings={lockDrawings}
                setLockDrawings={setLockDrawings}
                hideDrawings={hideDrawings}
                setHideDrawings={setHideDrawings}
                onUndo={() => {
                  setDrawings((prev) => prev.slice(0, -1));
                  setSelectedDrawingId(null);
                }}
                onClear={() => {
                  setDrawings([]);
                  setPendingPoints([]);
                  setSelectedDrawingId(null);
                }}
                hasDrawings={drawings.length > 0}
                accentColor={accentColor}
                isDark={isDark}
              />

              <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-bold text-[color:var(--color-ink)]">
                      {symbol} · {tf.toUpperCase()}
                    </span>
                    {displayBar ? (
                      <>
                        <span className="opacity-70">{fmtEst(displayBar.time, chartSettings.timezone)}</span>
                        <span>O <strong className="tabular-nums">{displayBar.open.toFixed(2)}</strong></span>
                        <span>H <strong className="tabular-nums text-emerald-500">{displayBar.high.toFixed(2)}</strong></span>
                        <span>L <strong className="tabular-nums text-rose-500">{displayBar.low.toFixed(2)}</strong></span>
                        <span>C <strong className="tabular-nums">{displayBar.close.toFixed(2)}</strong></span>
                        <span>V <strong className="tabular-nums opacity-80">{displayBar.volume}</strong></span>
                      </>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px] opacity-75">
                    {chartSettings.showCountdown ? (
                      <span className="rounded bg-current/10 px-1.5 py-0.5 font-semibold tabular-nums">
                        {barCountdown}
                      </span>
                    ) : null}
                    <span>Right-click to trade · Bar {visibleBars.length}/{bars.length}</span>
                  </div>
                </div>

                {error ? (
                  <div className="grid h-[540px] place-items-center text-[13px] text-rose-500">{error}</div>
                ) : loading ? (
                  <div className="grid h-[540px] place-items-center text-[13px] opacity-65">
                    Loading {symbol} {month} ({tf}) candlesticks...
                  </div>
                ) : null}

                <div className="relative min-h-0 flex-1 overflow-hidden">
                  <FavoritesFloatingBar
                    favorites={favorites}
                    tool={tool}
                    setTool={(t) => {
                      setTool(t);
                      setPendingPoints([]);
                    }}
                    accentColor={accentColor}
                    isDark={isDark}
                  />

                  {selectedDrawingId ? (() => {
                    const sel = drawings.find((d) => d.id === selectedDrawingId);
                    if (!sel) return null;
                    return (
                      <DrawingPropertiesBar
                        drawing={sel}
                        isDark={isDark}
                        onUpdate={(patch) =>
                          setDrawings((prev) =>
                            prev.map((d) => (d.id === sel.id ? { ...d, ...patch } : d))
                          )
                        }
                        onClone={() => {
                          const cloned = { ...sel, id: `${Date.now()}-clone` };
                          setDrawings((prev) => [...prev, cloned]);
                          setSelectedDrawingId(cloned.id);
                          notify('Cloned drawing');
                        }}
                        onEditText={
                          sel.kind === 'text' || sel.kind === 'callout'
                            ? () =>
                                setInlineTextPrompt({
                                  mode: 'edit',
                                  kind: sel.kind,
                                  a: sel.a,
                                  b: sel.kind === 'callout' ? sel.b : undefined,
                                  editId: sel.id,
                                  value: sel.label,
                                })
                            : undefined
                        }
                        onExecuteRr={
                          sel.kind === 'long_rr' || sel.kind === 'short_rr'
                            ? () => {
                                const side = sel.kind === 'long_rr' ? 'long' : 'short';
                                const rewardPts = Math.abs(sel.b.price - sel.a.price);
                                const sl =
                                  sel.slPrice ??
                                  roundToTick(
                                    side === 'long'
                                      ? sel.a.price - Math.max(activeSymbolInfo.tickSize, rewardPts * 0.5)
                                      : sel.a.price + Math.max(activeSymbolInfo.tickSize, rewardPts * 0.5),
                                    activeSymbolInfo.tickSize
                                  );
                                openMarketOrder(side, { slPrice: sl, tpPrice: sel.b.price });
                              }
                            : undefined
                        }
                        onDelete={() => {
                          setDrawings((prev) => prev.filter((d) => d.id !== sel.id));
                          setSelectedDrawingId(null);
                        }}
                      />
                    );
                  })() : null}

                  <div
                    ref={containerRef}
                    onContextMenu={handleChartContextMenu}
                    onDoubleClick={() => setSettingsOpen(true)}
                    className={cn(
                      'w-full',
                      tool !== 'crosshair' && 'cursor-crosshair',
                      (loading || error) && 'hidden'
                    )}
                  />

                  {!loading && !error ? (
                    <DrawingSvgOverlay
                      projected={projectedDrawings}
                      selectedId={selectedDrawingId}
                      tickSize={activeSymbolInfo.tickSize}
                      pointValue={activeSymbolInfo.pointValue}
                      hideDrawings={hideDrawings}
                      snapDot={snapDot}
                      onStartHandleDrag={(id, target) => {
                        if (lockDrawings) return;
                        dragHandleRef.current = { id, target, startY: 0, startPrice: 0, startLogical: 0 };
                        chartRef.current?.applyOptions({ handleScroll: false });
                      }}
                    />
                  ) : null}

                {/* TradingView-style Floating Top-Left Buy / Sell Buttons */}
                {!loading && !error && currentBar ? (
                  <div
                    className={cn(
                      'pointer-events-auto absolute top-2 left-2 z-20 flex items-center gap-1 rounded-lg border border-[color:var(--color-line)] p-0.5 font-mono text-[10px] shadow-md backdrop-blur-md',
                      isDark ? 'bg-slate-900/90 text-slate-100' : 'bg-white/95 text-slate-900'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => openMarketOrder('short')}
                      className="flex flex-col items-start rounded-md bg-rose-600 px-2 py-0.5 text-white transition hover:bg-rose-500"
                    >
                      <span className="font-bold leading-tight tabular-nums">{bidPrice.toFixed(2)}</span>
                      <span className="text-[8.5px] uppercase opacity-90">SELL</span>
                    </button>
                    <input
                      type="number"
                      aria-label="Chart order quantity"
                      min={1}
                      max={50}
                      value={contracts}
                      onChange={(e) => setContracts(Math.max(1, Number(e.target.value) || 1))}
                      className="h-7 w-9 rounded bg-transparent text-center font-bold text-[color:var(--color-ink)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => openMarketOrder('long')}
                      className="flex flex-col items-end rounded-md bg-sky-600 px-2 py-0.5 text-white transition hover:bg-sky-500"
                    >
                      <span className="font-bold leading-tight tabular-nums">{askPrice.toFixed(2)}</span>
                      <span className="text-[8.5px] uppercase opacity-90">BUY</span>
                    </button>
                  </div>
                ) : null}

                {!loading && !error ? (
                  <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                    {overlayPills.map((pill) => {
                      const isDraggable = pill.kind === 'sl' || pill.kind === 'tp' || pill.kind === 'order';
                      return (
                        <div
                          key={pill.key}
                          style={{ top: pill.y }}
                          className="pointer-events-auto absolute right-20 -translate-y-1/2"
                        >
                          <div className="flex items-center gap-1">
                            {pill.kind === 'pos' ? (
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  title="Drag up/down to set Take Profit"
                                  onPointerDown={(e) => startOrderPillDrag({ kind: 'tp' }, e)}
                                  className="cursor-ns-resize rounded border border-emerald-400/60 bg-emerald-600/90 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white shadow hover:bg-emerald-500"
                                >
                                  TP
                                </button>
                                <button
                                  type="button"
                                  title="Drag up/down to set Stop Loss"
                                  onPointerDown={(e) => startOrderPillDrag({ kind: 'sl' }, e)}
                                  className="cursor-ns-resize rounded border border-rose-400/60 bg-rose-600/90 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white shadow hover:bg-rose-500"
                                >
                                  SL
                                </button>
                              </div>
                            ) : null}

                            <div
                              onPointerDown={
                                isDraggable
                                  ? (e) => {
                                      if ((e.target as HTMLElement).closest('button')) return;
                                      if (pill.kind === 'sl') startOrderPillDrag({ kind: 'sl' }, e);
                                      else if (pill.kind === 'tp') startOrderPillDrag({ kind: 'tp' }, e);
                                      else if (pill.kind === 'order') {
                                        startOrderPillDrag({ kind: 'order', id: pill.key.replace(/^ord-/, '') }, e);
                                      }
                                    }
                                  : undefined
                              }
                              title={isDraggable ? 'Drag vertically to adjust price & live $ P&L' : undefined}
                              className={cn(
                                'inline-flex items-center overflow-hidden rounded-md border text-[10.5px] font-mono font-semibold shadow-md backdrop-blur-md select-none',
                                isDraggable && 'cursor-ns-resize',
                                pill.kind === 'pos' &&
                                  (pill.side === 'long'
                                    ? 'border-emerald-500/60 bg-emerald-600 text-white'
                                    : 'border-rose-500/60 bg-rose-600 text-white'),
                                pill.kind === 'sl' && 'border-rose-500/70 bg-rose-950/95 text-rose-100',
                                pill.kind === 'tp' && 'border-emerald-500/70 bg-emerald-950/95 text-emerald-100',
                                pill.kind === 'order' &&
                                  (pill.side === 'long'
                                    ? 'border-sky-400/60 bg-sky-600 text-white'
                                    : 'border-amber-400/60 bg-amber-600 text-white')
                              )}
                            >
                              {isDraggable ? (
                                <span className="border-r border-white/15 px-1.5 py-0.5 opacity-75">⋮⋮</span>
                              ) : null}
                              <span className="px-2 py-0.5">{pill.label}</span>
                              {pill.sublabel ? (
                                <span className="border-l border-white/20 bg-black/25 px-2 py-0.5 tabular-nums">
                                  {pill.sublabel}
                                </span>
                              ) : null}
                              {pill.onCancel ? (
                                <button
                                  type="button"
                                  onClick={pill.onCancel}
                                  aria-label={`Cancel ${pill.label}`}
                                  className="border-l border-white/20 px-1.5 py-0.5 hover:bg-black/30"
                                >
                                  ×
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                </div>

                {/* Floating Scalp DOM Bar (inline when normal; rendered fixed at bottom-center when Full Screen) */}
                {showScalpBar && !isFullscreen && !loading && !error && currentBar ? (
                  <div
                    aria-label="Scalp DOM Bar"
                    className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)]/90 px-3 py-2 backdrop-blur-xl"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold">CME:{symbol}</span>
                      <button
                        type="button"
                        onClick={() => openMarketOrder('long')}
                        className="h-8 rounded-lg bg-sky-600 px-3 text-[11.5px] font-semibold text-white transition hover:bg-sky-500"
                      >
                        Buy {contracts} Mkt
                      </button>
                      <input
                        type="number"
                        aria-label="Scalp quantity"
                        min={1}
                        max={50}
                        value={contracts}
                        onChange={(e) => setContracts(Math.max(1, Number(e.target.value) || 1))}
                        className="h-8 w-14 rounded-lg border border-current/15 bg-current/[0.04] px-2 text-center font-mono text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={() => openMarketOrder('short')}
                        className="h-8 rounded-lg bg-rose-600 px-3 text-[11.5px] font-semibold text-white transition hover:bg-rose-500"
                      >
                        Sell {contracts} Mkt
                      </button>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => placePendingOrder('long', bidPrice)}
                        className="h-8 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 font-semibold text-emerald-500 hover:bg-emerald-500/25"
                      >
                        Join Bid {bidPrice.toFixed(2)}
                      </button>
                      <button
                        type="button"
                        onClick={() => placePendingOrder('short', askPrice)}
                        className="h-8 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 font-semibold text-rose-500 hover:bg-rose-500/25"
                      >
                        Join Ask {askPrice.toFixed(2)}
                      </button>
                      {position ? (
                        <button
                          type="button"
                          onClick={() => flattenPosition()}
                          className="h-8 rounded-lg border border-current/20 px-2.5 font-sans font-semibold hover:bg-current/10"
                        >
                          Flatten
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* TradingView Bottom Status Bar: Quick Ranges (left) + Scale Toggles % / log / auto (right) */}
                {!loading && !error && currentBar ? (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-1.5 font-mono text-[10.5px]">
                    <div className="flex items-center gap-1">
                      {[
                        { label: '50b', count: 50 },
                        { label: '120b', count: 120 },
                        { label: '250b', count: 250 },
                        { label: 'All', count: visibleBars.length },
                      ].map((rng) => (
                        <button
                          key={rng.label}
                          type="button"
                          onClick={() => {
                            const ts = chartRef.current?.timeScale();
                            if (!ts) return;
                            const total = visibleBars.length;
                            const from = Math.max(0, total - rng.count);
                            ts.setVisibleLogicalRange({ from, to: total + 3 });
                          }}
                          className="rounded px-1.5 py-0.5 text-[10px] font-semibold opacity-70 transition hover:bg-current/10 hover:opacity-100"
                        >
                          {rng.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="hidden sm:inline opacity-65">
                        {fmtEst(currentBar.time, chartSettings.timezone)}
                      </span>
                      <button
                        type="button"
                        title="Percentage price scale"
                        onClick={() =>
                          updateChartSettings({
                            ...chartSettings,
                            scaleMode: chartSettings.scaleMode === 'percentage' ? 'normal' : 'percentage',
                          })
                        }
                        className={cn(
                          'rounded px-1.5 py-0.5 font-semibold transition',
                          chartSettings.scaleMode === 'percentage'
                            ? 'bg-sky-500 text-white'
                            : 'opacity-70 hover:bg-current/10 hover:opacity-100'
                        )}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        title="Logarithmic price scale"
                        onClick={() =>
                          updateChartSettings({
                            ...chartSettings,
                            scaleMode: chartSettings.scaleMode === 'log' ? 'normal' : 'log',
                          })
                        }
                        className={cn(
                          'rounded px-1.5 py-0.5 font-semibold transition',
                          chartSettings.scaleMode === 'log'
                            ? 'bg-sky-500 text-white'
                            : 'opacity-70 hover:bg-current/10 hover:opacity-100'
                        )}
                      >
                        log
                      </button>
                      <button
                        type="button"
                        title="Auto-fit price scale"
                        onClick={() => {
                          candleSeriesRef.current?.priceScale().applyOptions({ autoScale: true });
                          chartRef.current?.timeScale().scrollToRealTime();
                        }}
                        className="rounded px-1.5 py-0.5 font-semibold opacity-70 transition hover:bg-current/10 hover:opacity-100"
                      >
                        auto
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {domLadderOpen && currentBar ? (
              <BacktestDomLadder
                symbol={symbol}
                currentPrice={currentBar.close}
                tickSize={activeSymbolInfo.tickSize}
                qty={contracts}
                positionSide={position?.side ?? null}
                positionEntry={position?.entryPrice ?? null}
                pendingOrders={pendingOrders.map((o) => ({
                  id: o.id,
                  side: o.side,
                  type: o.kind,
                  price: o.price,
                  qty: o.contracts,
                }))}
                onPlaceOrder={(side, _type, price) => placePendingOrder(side, price)}
                onClose={() => setDomLadderOpen(false)}
              />
            ) : null}
          </div>

          {/* Synchronized Multi-Chart Side Panes (2-Split or 3-Grid) */}
          {chartLayout !== 'single' ? (
            <div className="flex flex-col gap-3">
              <BacktestMiniChart
                symbol={secondarySymbol}
                month={month}
                tf="15m"
                replayTime={currentBar?.time ?? null}
                height={chartLayout === 'grid' ? 255 : 535}
                timezone={chartSettings.timezone}
                upColor={chartSettings.upColor}
                downColor={chartSettings.downColor}
              />
              {chartLayout === 'grid' ? (
                <BacktestMiniChart
                  symbol={symbol}
                  month={month}
                  tf="1m"
                  replayTime={currentBar?.time ?? null}
                  height={255}
                  timezone={chartSettings.timezone}
                  upColor={chartSettings.upColor}
                  downColor={chartSettings.downColor}
                />
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right Paper Execution & Session Panel (toggleable via Trade button; hidden in Fullscreen) */}
        {!isFullscreen && showTradeTicket ? (
          <div className="space-y-3">
            <div className="sl-win-secondary space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold">Order Ticket &amp; Risk</h3>
                {propPassed ? (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-500">
                    Eval Passed
                  </span>
                ) : propBusted ? (
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-500">
                    Max DD Hit
                  </span>
                ) : null}
              </div>

              <div>
                <span className="mb-1 block text-[10.5px] font-medium opacity-65">Prop Firm Mode</span>
                <GlassSelect
                  ariaLabel="Prop Firm Mode"
                  variant="field"
                  value={propMode}
                  onChange={setPropMode}
                  options={PROP_MODES.map((p) => ({ value: p.id, label: p.label }))}
                />
                {Number.isFinite(activeProp.target) ? (() => {
                  const progressPct = Math.max(
                    0,
                    Math.min(100, Math.round(((sessionStats.realized + unrealizedPnl) / activeProp.target) * 100))
                  );
                  return (
                    <div className="mt-2 space-y-1 text-[10px] font-mono">
                      <div className="flex justify-between opacity-75">
                        <span>Target Progress</span>
                        <span>{progressPct}% of {money(activeProp.target, currency)}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
                        <div
                          className={cn('h-full transition-all', propBusted ? 'bg-rose-500' : 'bg-emerald-500')}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })() : null}
              </div>

              <div className="grid grid-cols-4 gap-2">
                <label className="text-[10.5px]">
                  <span className="mb-1 block opacity-65">Qty</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={contracts}
                    onChange={(e) => setContracts(Math.max(1, Number(e.target.value) || 1))}
                    className="h-8 w-full rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[10.5px]">
                  <span className="mb-1 block opacity-65">SL (pts)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={slPts}
                    onChange={(e) => setSlPts(e.target.value)}
                    className="h-8 w-full rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[10.5px]">
                  <span className="mb-1 block opacity-65">TP (pts)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={tpPts}
                    onChange={(e) => setTpPts(e.target.value)}
                    className="h-8 w-full rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[10.5px]">
                  <span className="mb-1 block opacity-65">Fee/side</span>
                  <input
                    type="number"
                    step="0.25"
                    value={commissionPerSide}
                    onChange={(e) => setCommissionPerSide(e.target.value)}
                    className="h-8 w-full rounded-lg border border-current/15 bg-current/[0.04] px-2 font-mono text-[12px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={!currentBar}
                  onClick={() => openMarketOrder('long')}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-[12px] font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <TrendingUp className="h-3.5 w-3.5" /> Buy Mkt
                </button>
                <button
                  type="button"
                  disabled={!currentBar}
                  onClick={() => openMarketOrder('short')}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-[12px] font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  <TrendingDown className="h-3.5 w-3.5" /> Sell Mkt
                </button>
              </div>

              {position ? (
                <div className="space-y-2 rounded-xl border border-current/15 bg-current/[0.04] p-3 text-[11.5px]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold uppercase">
                      {position.side} {position.contracts} {symbol}
                    </span>
                    <span
                      className={cn(
                        'font-mono font-bold tabular-nums',
                        unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      )}
                    >
                      {money(unrealizedPnl, currency, true)}
                    </span>
                  </div>
                  <div className="font-mono text-[10.5px] opacity-70">
                    Entry {position.entryPrice.toFixed(2)}
                    {position.stopPrice != null ? ` · SL ${position.stopPrice.toFixed(2)}` : ''}
                    {position.targetPrice != null ? ` · TP ${position.targetPrice.toFixed(2)}` : ''}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={moveSlToBreakeven}
                      className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-current/15 text-[10.5px] font-semibold hover:bg-current/10"
                    >
                      <ShieldCheck className="h-3 w-3" /> BE
                    </button>
                    <button
                      type="button"
                      onClick={closePartialHalf}
                      className="h-7 rounded-lg border border-current/15 text-[10.5px] font-semibold hover:bg-current/10"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => openMarketOrder(position.side === 'long' ? 'short' : 'long')}
                      className="inline-flex h-7 items-center justify-center gap-1 rounded-lg border border-current/15 text-[10.5px] font-semibold hover:bg-current/10"
                    >
                      <ArrowLeftRight className="h-3 w-3" /> Rev
                    </button>
                    <button
                      type="button"
                      onClick={() => flattenPosition()}
                      className="h-7 rounded-lg bg-current/15 text-[10.5px] font-semibold hover:bg-current/25"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : null}

              {pendingOrders.length > 0 ? (
                <div className="space-y-1.5 border-t border-current/10 pt-2">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider opacity-60">
                    Pending Orders ({pendingOrders.length})
                  </div>
                  {pendingOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between rounded-lg border border-current/10 bg-current/[0.03] px-2.5 py-1.5 font-mono text-[11px]"
                    >
                      <span>
                        {ord.side.toUpperCase()} {ord.kind.toUpperCase()} {ord.contracts} @ {ord.price.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        aria-label="Cancel pending order"
                        onClick={() => setPendingOrders((prev) => prev.filter((o) => o.id !== ord.id))}
                        className="text-rose-500 hover:opacity-80"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="sl-win-secondary space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold">Session P&amp;L</h3>
                {trades.length > 0 ? (
                  <button
                    type="button"
                    onClick={exportSessionCsv}
                    className="inline-flex items-center gap-1 text-[11px] font-medium opacity-75 hover:opacity-100"
                  >
                    <Download className="h-3 w-3" /> CSV
                  </button>
                ) : null}
              </div>

              {trades.length > 0 ? (
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {trades.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-lg border border-current/10 bg-current/[0.03] px-2.5 py-1.5 font-mono text-[11px]"
                    >
                      <span>
                        {t.side.toUpperCase()} {t.contracts} ({t.reason.toUpperCase()})
                      </span>
                      <span className={t.pnl >= 0 ? 'font-semibold text-emerald-500' : 'font-semibold text-rose-500'}>
                        {money(t.pnl, currency, true)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] opacity-60">
                  Right-click any price level on the chart to place a Limit/Stop order, or use the Scalp DOM bar.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* TradingView-style Bottom Terminal Panel (hidden in Fullscreen) */}
      {!isFullscreen && currentBar ? (
        <BacktestTerminalDrawer
          currency={currency}
          symbol={symbol}
          currentPrice={currentBar.close}
          startingBalance={activeProp.startBalance}
          position={
            position
              ? {
                  side: position.side,
                  qty: position.contracts,
                  entryPrice: position.entryPrice,
                  slPrice: position.stopPrice,
                  tpPrice: position.targetPrice,
                }
              : null
          }
          unrealizedPnl={unrealizedPnl}
          pendingOrders={pendingOrders.map((o) => ({
            id: o.id,
            side: o.side,
            type: o.kind,
            price: o.price,
            qty: o.contracts,
          }))}
          trades={trades.map((t) => ({
            id: t.id,
            side: t.side,
            qty: t.contracts,
            entryPrice: t.entryPrice,
            exitPrice: t.exitPrice,
            entryTime: t.entryTime,
            exitTime: t.exitTime,
            pnlUsd: t.pnl,
            reason: t.reason,
          }))}
          alerts={alerts}
          onMoveSlBe={moveSlToBreakeven}
          onPartialClose={closePartialHalf}
          onReverse={() => {
            if (position) openMarketOrder(position.side === 'long' ? 'short' : 'long');
          }}
          onFlatten={() => flattenPosition()}
          onCancelOrder={(id) => setPendingOrders((prev) => prev.filter((o) => o.id !== id))}
          onDeleteAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
          onExportCsv={exportSessionCsv}
          fmtTime={(ts) => fmtEst(ts, chartSettings.timezone)}
        />
      ) : null}

      {/* Right-Click Chart Context Menu */}
      {contextMenu ? (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          role="menu"
          aria-label="Chart order menu"
          className={cn(
            'sl-popover fixed z-[230] w-60 rounded-2xl border border-[color:var(--color-line)] p-1.5 text-[12px] shadow-2xl backdrop-blur-xl',
            isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
          )}
        >
          <div className="border-b border-[color:var(--color-line-soft)] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[color:var(--color-muted)]">
            {symbol} @ {contextMenu.price.toFixed(2)}
          </div>
          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                placePendingOrder('long', contextMenu.price);
                setContextMenu(null);
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left font-medium text-emerald-500 hover:bg-emerald-500/10"
            >
              <span>
                {currentBar && contextMenu.price <= currentBar.close ? 'Buy Limit' : 'Buy Stop'} @ {contextMenu.price.toFixed(2)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                placePendingOrder('short', contextMenu.price);
                setContextMenu(null);
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left font-medium text-rose-500 hover:bg-rose-500/10"
            >
              <span>
                {currentBar && contextMenu.price >= currentBar.close ? 'Sell Limit' : 'Sell Stop'} @ {contextMenu.price.toFixed(2)}
              </span>
            </button>

            <div className="my-1 border-t border-[color:var(--color-line-soft)]" />

            <button
              type="button"
              onClick={() => {
                openMarketOrder('long');
                setContextMenu(null);
              }}
              className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
            >
              Buy Market Now ({contracts} {symbol})
            </button>
            <button
              type="button"
              onClick={() => {
                openMarketOrder('short');
                setContextMenu(null);
              }}
              className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
            >
              Sell Market Now ({contracts} {symbol})
            </button>

            {position ? (
              <>
                <div className="my-1 border-t border-[color:var(--color-line-soft)]" />
                <button
                  type="button"
                  onClick={() => {
                    setPosition({ ...position, stopPrice: contextMenu.price });
                    notify(`Moved SL to ${contextMenu.price.toFixed(2)}`);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-rose-400 hover:bg-[color:var(--color-line-soft)]"
                >
                  Move Stop Loss to {contextMenu.price.toFixed(2)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPosition({ ...position, targetPrice: contextMenu.price });
                    notify(`Moved TP to ${contextMenu.price.toFixed(2)}`);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-emerald-400 hover:bg-[color:var(--color-line-soft)]"
                >
                  Move Take Profit to {contextMenu.price.toFixed(2)}
                </button>
              </>
            ) : null}

            <div className="my-1 border-t border-[color:var(--color-line-soft)]" />

            <button
              type="button"
              onClick={() => {
                setDrawings((prev) => [...prev, { id: `${Date.now()}`, kind: 'hline', price: contextMenu.price }]);
                setContextMenu(null);
              }}
              className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
            >
              Add Price Level @ {contextMenu.price.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() => {
                const cond = currentBar && contextMenu.price >= currentBar.close ? 'above' : 'below';
                setAlerts((prev) => [
                  ...prev,
                  { id: `${Date.now()}`, price: contextMenu.price, condition: cond, triggered: false },
                ]);
                notify(`Alert set: ${symbol} ${cond} ${contextMenu.price.toFixed(2)}`);
                setContextMenu(null);
              }}
              className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left text-amber-500 hover:bg-[color:var(--color-line-soft)]"
            >
              Add Alert @ {contextMenu.price.toFixed(2)}
            </button>
            {contextMenu.barIndex != null ? (
              <button
                type="button"
                onClick={() => {
                  jumpToBar(contextMenu.barIndex!);
                  setContextMenu(null);
                }}
                className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
              >
                Jump Replay Here (Bar {contextMenu.barIndex})
              </button>
            ) : null}
            <div className="my-1 border-t border-[color:var(--color-line-soft)]" />
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(true);
                setContextMenu(null);
              }}
              className="flex w-full items-center rounded-xl px-2.5 py-1.5 text-left hover:bg-[color:var(--color-line-soft)]"
            >
              Chart Settings…
            </button>
          </div>
        </div>
      ) : null}

      {/* Fullscreen Docked Scalp DOM Bar (clean bottom bar, never overlaps candles) */}
      {isFullscreen && showScalpBar && !loading && !error && currentBar ? (
        <div
          aria-label="Scalp DOM Bar"
          className={cn(
            'flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[color:var(--color-line)] px-4 py-2 shadow-xl backdrop-blur-xl',
            isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
          )}
        >
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-bold">CME:{symbol}</span>
            <button
              type="button"
              onClick={() => openMarketOrder('long')}
              className="h-8 rounded-lg bg-sky-600 px-3 text-[11.5px] font-semibold text-white transition hover:bg-sky-500"
            >
              Buy {contracts} Mkt
            </button>
            <input
              type="number"
              aria-label="Scalp quantity"
              min={1}
              max={50}
              value={contracts}
              onChange={(e) => setContracts(Math.max(1, Number(e.target.value) || 1))}
              className="h-8 w-14 rounded-lg border border-current/15 bg-current/[0.04] px-2 text-center font-mono text-[12px]"
            />
            <button
              type="button"
              onClick={() => openMarketOrder('short')}
              className="h-8 rounded-lg bg-rose-600 px-3 text-[11.5px] font-semibold text-white transition hover:bg-rose-500"
            >
              Sell {contracts} Mkt
            </button>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => placePendingOrder('long', bidPrice)}
              className="h-8 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 font-semibold text-emerald-500 hover:bg-emerald-500/25"
            >
              Join Bid {bidPrice.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={() => placePendingOrder('short', askPrice)}
              className="h-8 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 font-semibold text-rose-500 hover:bg-rose-500/25"
            >
              Join Ask {askPrice.toFixed(2)}
            </button>
            {position ? (
              <button
                type="button"
                onClick={() => flattenPosition()}
                className="h-8 rounded-lg border border-current/20 px-2.5 font-sans font-semibold hover:bg-current/10"
              >
                Flatten
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Custom Pine Script Indicator Studio Modal */}
      {pineModalOpen ? (
        <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-label="Pine Script Indicators"
            className="surface w-full max-w-2xl rounded-2xl p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-3">
              <div>
                <h2 className="text-[14px] font-semibold text-[color:var(--color-ink)]">
                  Pine Script Indicators
                </h2>
                <p className="text-[11.5px] text-[color:var(--color-muted)]">
                  Paste TradingView Pine Script (ta.ema, ta.sma, ta.highest, ta.lowest, ta.bb_upper/lower, ta.vwap, plot) to overlay on your backtest chart.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPineModalOpen(false)}
                aria-label="Close Pine Script modal"
                className="rounded-lg p-1 text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {PINE_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setPineName(p.name);
                    setPineCode(p.code);
                  }}
                  className="rounded-full border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 py-1 text-[11px] font-medium hover:bg-[color:var(--color-panel-hover)]"
                >
                  {p.name}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!pinePrompt.trim()) return;
                const gen = generatePineFromPrompt(pinePrompt);
                setPineName(gen.name);
                setPineCode(gen.code);
                notify(`Generated Pine Script for "${gen.name}"`);
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={pinePrompt}
                onChange={(e) => setPinePrompt(e.target.value)}
                placeholder="Describe in plain English (e.g. Bollinger 20 2, EMA 9 21 55, Donchian 20, ATR Keltner, VWAP)..."
                className="h-9 flex-1 rounded-xl border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] px-3 text-[12px] text-[color:var(--color-ink)]"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-[11.5px] font-semibold text-sky-500 hover:bg-sky-500/25"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Pine
              </button>
            </form>

            <div className="mt-3 space-y-2">
              <input
                type="text"
                value={pineName}
                onChange={(e) => setPineName(e.target.value)}
                placeholder="Indicator name"
                className="h-9 w-full rounded-xl border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] px-3 text-[12.5px] text-[color:var(--color-ink)]"
              />
              <textarea
                rows={7}
                value={pineCode}
                onChange={(e) => setPineCode(e.target.value)}
                className="w-full rounded-xl border border-[color:var(--color-line)] bg-[var(--htt-input-bg)] p-3 font-mono text-[11.5px] text-[color:var(--color-ink)]"
              />
              {pineErrors.length > 0 ? (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-500">
                  {pineErrors.map((err, i) => (
                    <div key={i}>{err}</div>
                  ))}
                </div>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!pineCode.trim()) return;
                    persistPine([
                      ...pineIndicators,
                      {
                        id: `${Date.now()}`,
                        name: pineName.trim() || 'Custom Pine',
                        code: pineCode,
                        enabled: true,
                      },
                    ]);
                    notify(`Added Pine indicator "${pineName.trim() || 'Custom Pine'}"`);
                    setPineModalOpen(false);
                  }}
                  style={{ backgroundColor: accentColor }}
                  className="rounded-xl px-4 py-2 text-[12px] font-semibold text-white"
                >
                  Add to Chart
                </button>
              </div>
            </div>

            {pineIndicators.length > 0 ? (
              <div className="mt-4 space-y-1.5 border-t border-[color:var(--color-line-soft)] pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                  Saved Indicators ({pineIndicators.length})
                </div>
                {pineIndicators.map((ind) => (
                  <div
                    key={ind.id}
                    className="flex items-center justify-between rounded-xl border border-[color:var(--color-line-soft)] px-3 py-1.5 text-[12px]"
                  >
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={ind.enabled}
                        onChange={() =>
                          persistPine(
                            pineIndicators.map((x) => (x.id === ind.id ? { ...x, enabled: !x.enabled } : x))
                          )
                        }
                      />
                      <span className="font-medium">{ind.name}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => persistPine(pineIndicators.filter((x) => x.id !== ind.id))}
                      className="text-[11px] font-semibold text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Saved Backtest Sessions Modal */}
      {sessionsModalOpen ? (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setSessionsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Backtest Sessions"
            className={cn(
              'w-full max-w-lg rounded-2xl border border-[color:var(--color-line)] p-5 shadow-2xl',
              isDark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[color:var(--color-line)] pb-2.5">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-sky-500" />
                <h3 className="text-[14px] font-bold">Backtest Sessions</h3>
              </div>
              <button
                type="button"
                aria-label="Close sessions modal"
                onClick={() => setSessionsModalOpen(false)}
                className="rounded p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = sessionNameInput.trim() || `${symbol} ${tf.toUpperCase()} (${month})`;
                const sess: SavedBacktestSession = {
                  id: `${Date.now()}`,
                  name,
                  symbol,
                  month,
                  tf,
                  cursor,
                  propMode,
                  trades,
                  netPnl: sessionStats.realized,
                  savedAt: Date.now(),
                };
                persistSavedSessions([sess, ...savedSessions].slice(0, 20));
                setSessionNameInput('');
                notify(`Saved session "${name}"`);
              }}
              className="mb-4 flex gap-2"
            >
              <input
                type="text"
                value={sessionNameInput}
                onChange={(e) => setSessionNameInput(e.target.value)}
                placeholder={`Session name (e.g. ${symbol} NY Open Scalp)`}
                className="h-9 flex-1 rounded-xl border border-[color:var(--color-line)] bg-transparent px-3 text-[12px]"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 text-[12px] font-bold text-white hover:bg-sky-600"
              >
                <Save className="h-3.5 w-3.5" />
                Save Current
              </button>
            </form>

            {savedSessions.length > 0 ? (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {savedSessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[color:var(--color-line)] p-2.5 text-[12px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{s.name}</div>
                      <div className="font-mono text-[10.5px] opacity-70">
                        {s.symbol} · {s.tf.toUpperCase()} · Bar {s.cursor} · {s.trades.length} trades ·{' '}
                        <span className={s.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                          {money(s.netPnl, currency, true)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          pendingResumeRef.current = { cursor: s.cursor, trades: s.trades };
                          setSymbol(s.symbol);
                          setMonth(s.month);
                          setTf(s.tf);
                          setPropMode(s.propMode);
                          if (s.symbol === symbol && s.month === month && s.tf === tf) {
                            pendingResumeRef.current = null;
                            setCursor(Math.max(10, Math.min(bars.length, s.cursor)));
                            setTrades(s.trades);
                          }
                          setSessionsModalOpen(false);
                          notify(`Resumed "${s.name}"`);
                        }}
                        className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-500 hover:bg-emerald-500/25"
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${s.name}`}
                        onClick={() => persistSavedSessions(savedSessions.filter((x) => x.id !== s.id))}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-[12px] opacity-65">
                No saved replay sessions yet. Save your current session above to resume it anytime.
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Chart & Execution Settings Modal */}
      <BacktestSettingsModal
        open={settingsOpen}
        settings={chartSettings}
        onChange={updateChartSettings}
        onClose={() => setSettingsOpen(false)}
        isDark={isDark}
      />

      {/* Jump to Date / Session Modal */}
      {jumpModalOpen ? (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setJumpModalOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Jump Replay to Date or Session"
            className={cn(
              'w-full max-w-md rounded-2xl border border-[color:var(--color-line)] p-5 shadow-2xl',
              isDark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[color:var(--color-line)] pb-2.5">
              <h3 className="text-[14px] font-bold">Jump to Session or Date</h3>
              <button
                type="button"
                aria-label="Close Jump modal"
                onClick={() => setJumpModalOpen(false)}
                className="rounded p-1 text-[color:var(--color-muted)] hover:bg-current/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-[12px]">
              <div>
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                  Quick Session Opens (NY Time)
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'NY Open (9:30 AM)', targetMins: 9 * 60 + 30 },
                    { label: 'London Open (3:00 AM)', targetMins: 3 * 60 },
                    { label: 'Tokyo Open (7:00 PM)', targetMins: 19 * 60 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        const found = bars.findIndex((b, idx) => idx >= 15 && Math.abs(getNyParts(b.time).mins - preset.targetMins) <= 15);
                        if (found >= 0) {
                          jumpToBar(found + 1);
                          notify(`Jumped to ${preset.label}`);
                        } else {
                          notify('No matching session bar found in loaded slice');
                        }
                        setJumpModalOpen(false);
                      }}
                      className="rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 font-semibold hover:bg-current/5"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-[color:var(--color-line)] pt-3">
                <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                  Jump to Date (YYYY-MM-DD)
                </label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    aria-label="Jump to date"
                    value={jumpDateInput}
                    onChange={(e) => setJumpDateInput(e.target.value)}
                    className={cn(
                      'h-9 flex-1 rounded-xl border border-[color:var(--color-line)] px-2.5 font-mono text-[12px]',
                      isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!jumpDateInput) return;
                      const found = bars.findIndex((b) => getNyParts(b.time).dateKey >= jumpDateInput);
                      if (found >= 0) {
                        jumpToBar(Math.max(15, found + 1));
                        notify(`Jumped to ${jumpDateInput}`);
                      } else {
                        notify('Date is beyond loaded bars');
                      }
                      setJumpModalOpen(false);
                    }}
                    className="rounded-xl bg-sky-500 px-3.5 text-[12px] font-bold text-white hover:bg-sky-600"
                  >
                    Jump
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Inline Text / Callout Editor Dialog */}
      {inlineTextPrompt ? (
        <div
          className="fixed inset-0 z-[265] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setInlineTextPrompt(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const txt = inlineTextPrompt.value.trim();
              if (txt) {
                if (inlineTextPrompt.mode === 'edit' && inlineTextPrompt.editId) {
                  setDrawings((prev) =>
                    prev.map((d) =>
                      d.id === inlineTextPrompt.editId && (d.kind === 'text' || d.kind === 'callout')
                        ? { ...d, label: txt }
                        : d
                    )
                  );
                } else if (inlineTextPrompt.kind === 'callout' && inlineTextPrompt.b) {
                  setDrawings((prev) => [
                    ...prev,
                    { id: `${Date.now()}`, kind: 'callout', a: inlineTextPrompt.a, b: inlineTextPrompt.b!, label: txt },
                  ]);
                } else {
                  setDrawings((prev) => [
                    ...prev,
                    { id: `${Date.now()}`, kind: 'text', a: inlineTextPrompt.a, label: txt },
                  ]);
                }
              }
              setInlineTextPrompt(null);
            }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full max-w-sm rounded-2xl border border-[color:var(--color-line)] p-4 shadow-2xl',
              isDark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
            )}
          >
            <h3 className="mb-2 text-[13px] font-bold">
              {inlineTextPrompt.mode === 'edit' ? 'Edit Chart Note' : 'Add Chart Note'}
            </h3>
            <input
              autoFocus
              aria-label="Chart note text"
              type="text"
              value={inlineTextPrompt.value}
              onChange={(e) => setInlineTextPrompt({ ...inlineTextPrompt, value: e.target.value })}
              className={cn(
                'h-9 w-full rounded-xl border border-[color:var(--color-line)] px-3 text-[12.5px]',
                isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
              )}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInlineTextPrompt(null)}
                className="rounded-xl border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-[11.5px] font-bold text-white hover:bg-sky-600"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {toast ? (
        <div
          className={cn(
            'sl-popover fixed right-5 bottom-4 z-[240] rounded-xl border border-[color:var(--color-line)] px-3.5 py-2 text-[12px] font-medium shadow-lg backdrop-blur-xl',
            isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
          )}
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
