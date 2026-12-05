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
  CheckCircle2,
  X,
  Flame,
  RefreshCw,
  Link2,
  Trash2,
  Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/components/brand';
import { SpatialDepthCard } from '@/components/spatial/uiverse';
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
  | 'journal'
  | 'trades'
  | 'accounts'
  | 'backtest'
  | 'notebook'
  | 'digest'
  | 'docs';

type TimeframeKey = '7d' | '30d' | '90d' | 'ytd' | '12m' | 'all' | 'custom';

interface TradingAccountItem {
  id: string;
  name: string;
  firm: string;
  type: 'Prop Eval' | 'Funded' | 'Personal';
  balance: number;
  startingBalance: number;
  profitTarget: number;
  maxDrawdown: number;
  dailyLossLimit: number;
  autoSyncProvider: 'none' | 'tradovate' | 'rithmic';
}

interface BrokerConnectionState {
  connected: boolean;
  username: string;
  environment: 'Prop / Demo' | 'Live';
  lastSynced: string;
}

interface DayJournalEntry {
  note: string;
  images: string[];
}

interface BacktestSessionItem {
  id: string;
  strategy: string;
  symbol: string;
  sampleSize: number;
  winRate: number;
  profitFactor: number;
  note: string;
}

interface NotebookItem {
  id: string;
  category: 'Pre-Market' | 'Psychology' | 'Playbook';
  title: string;
  body: string;
  updatedAt: string;
}

const TIMEFRAME_OPTIONS: { id: TimeframeKey; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'ytd', label: 'Year to date' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'all', label: 'All time' },
];

const TOUR_STEPS: { nav: NavSection; target: 'capture' | 'trades' | 'accounts' | 'calendar'; title: string; body: string }[] = [
  {
    nav: 'journal',
    target: 'capture',
    title: 'Log a trade in ten seconds.',
    body: 'Use "+ Log a trade" or drop screenshots right here. Instrument, side, and result are tracked automatically.',
  },
  {
    nav: 'trades',
    target: 'trades',
    title: 'Trades.',
    body: 'Every execution in one searchable table. Filter by wins/losses or symbol and inspect every fill.',
  },
  {
    nav: 'accounts',
    target: 'accounts',
    title: 'Accounts & Auto-Sync.',
    body: 'Add your prop, funded, or personal accounts and connect Rithmic or Tradovate for automatic tracking.',
  },
  {
    nav: 'journal',
    target: 'calendar',
    title: 'The Trading Calendar.',
    body: 'Click any day box to open its daily trades, write your journal reflection, and attach chart screenshots.',
  },
];

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: 'journal', label: 'Journal', icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'trades', label: 'Trades', icon: <ListOrdered className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'accounts', label: 'Accounts', icon: <Wallet className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'backtest', label: 'Backtest journal', icon: <FlaskConical className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'notebook', label: 'Notebook', icon: <BookOpen className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'digest', label: 'Weekly digest', icon: <CalendarRange className="h-4 w-4" strokeWidth={1.75} /> },
  { id: 'docs', label: 'Docs', icon: <FileText className="h-4 w-4" strokeWidth={1.75} /> },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const DAY_JOURNAL_STORAGE_KEY = 'htt.spatialLab.dayJournal.v1';

const INITIAL_ACCOUNTS: TradingAccountItem[] = [
  {
    id: 'acc-apex-50k',
    name: SYNTHETIC_PROP_ACCOUNT.label,
    firm: SYNTHETIC_PROP_ACCOUNT.firm,
    type: 'Prop Eval',
    balance: SYNTHETIC_PROP_ACCOUNT.balance,
    startingBalance: SYNTHETIC_PROP_ACCOUNT.startingBalance,
    profitTarget: SYNTHETIC_PROP_ACCOUNT.profitTarget,
    maxDrawdown: SYNTHETIC_PROP_ACCOUNT.maxDrawdown,
    dailyLossLimit: SYNTHETIC_PROP_ACCOUNT.dailyLossLimit,
    autoSyncProvider: 'rithmic',
  },
  {
    id: 'acc-personal-mnq',
    name: 'Personal Futures Main',
    firm: 'Tradovate',
    type: 'Personal',
    balance: 18420,
    startingBalance: 15000,
    profitTarget: 5000,
    maxDrawdown: 1500,
    dailyLossLimit: 600,
    autoSyncProvider: 'tradovate',
  },
];

const INITIAL_BACKTESTS: BacktestSessionItem[] = [
  {
    id: 'bt-1',
    strategy: 'London Open Liquidity Sweep',
    symbol: 'MNQ',
    sampleSize: 45,
    winRate: 64,
    profitFactor: 2.35,
    note: 'Best expectancy between 03:00–04:30 EST after Asia high/low raid.',
  },
  {
    id: 'bt-2',
    strategy: 'NY VWAP Pullback Continuation',
    symbol: 'ES',
    sampleSize: 38,
    winRate: 58,
    profitFactor: 1.92,
    note: 'Skip entries within 5 minutes of 10:00 AM red-folder news.',
  },
];

const INITIAL_NOTES: NotebookItem[] = [
  {
    id: 'note-1',
    category: 'Pre-Market',
    title: 'NY Open Checklist & Key Levels',
    body: '1. Mark Overnight High/Low & Previous Day High/Low.\n2. Wait for 9:30 AM opening drive liquidity sweep before entering.\n3. Hard daily stop: -$500 or 2 consecutive losses.',
    updatedAt: 'Dec 5, 2026',
  },
  {
    id: 'note-2',
    category: 'Psychology',
    title: 'Avoiding Overtrading After Green Mornings',
    body: 'Once +2R is locked in before 10:30 AM, reduce size by 50% or close the platform.',
    updatedAt: 'Dec 4, 2026',
  },
];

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

function getMondayFirstMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const jsDay = new Date(year, monthIndex, 1).getDay();
  const offset = (jsDay + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export interface SpatialJournalOverviewProps {
  accentColor: string;
  dark: boolean;
  customizerTrigger?: React.ReactNode;
}

export function SpatialJournalOverview({
  accentColor,
  dark,
  customizerTrigger,
}: SpatialJournalOverviewProps) {
  const rawReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduceMotion = mounted && Boolean(rawReducedMotion);

  const [activeNav, setActiveNav] = React.useState<NavSection>('journal');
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
  const [dayModalDate, setDayModalDate] = React.useState<string | null>(null);
  const [dayEntries, setDayEntries] = React.useState<Record<string, DayJournalEntry>>({
    '2026-12-05': {
      note: 'Clean London Open liquidity sweep on MNQ followed by ES VWAP pullback. Respected 0.5% risk cap.',
      images: [],
    },
  });

  const [balanceRange, setBalanceRange] = React.useState<AccountBalanceRange>('30D');
  const [balanceSeries, setBalanceSeries] = React.useState<AccountBalancePoint[]>(() =>
    SYNTHETIC_EQUITY_CURVE.map((pt) => ({ date: pt.date, balance: pt.equity })),
  );

  // Quick Log Trade modal
  const [quickLogOpen, setQuickLogOpen] = React.useState(false);
  const [customTrades, setCustomTrades] = React.useState<SyntheticTrade[]>([]);
  const [tradeSearch, setTradeSearch] = React.useState('');
  const [tradeFilter, setTradeFilter] = React.useState<'all' | 'wins' | 'losses'>('all');

  // Accounts & Auto-Sync state
  const [accounts, setAccounts] = React.useState<TradingAccountItem[]>(INITIAL_ACCOUNTS);
  const [addAccountOpen, setAddAccountOpen] = React.useState(false);
  const [newAccName, setNewAccName] = React.useState('');
  const [newAccFirm, setNewAccFirm] = React.useState('Apex Trader Funding');
  const [newAccType, setNewAccType] = React.useState<TradingAccountItem['type']>('Prop Eval');
  const [newAccBalance, setNewAccBalance] = React.useState('50000');
  const [newAccTarget, setNewAccTarget] = React.useState('3000');
  const [newAccDd, setNewAccDd] = React.useState('2500');
  const [newAccDll, setNewAccDll] = React.useState('1000');

  const [brokerConnections, setBrokerConnections] = React.useState<{
    rithmic: BrokerConnectionState;
    tradovate: BrokerConnectionState;
  }>({
    rithmic: {
      connected: false,
      username: '',
      environment: 'Prop / Demo',
      lastSynced: 'Not connected',
    },
    tradovate: {
      connected: false,
      username: '',
      environment: 'Prop / Demo',
      lastSynced: 'Not connected',
    },
  });
  const [connectBrokerModal, setConnectBrokerModal] = React.useState<'rithmic' | 'tradovate' | null>(null);
  const [brokerUserInput, setBrokerUserInput] = React.useState('');
  const [brokerEnvInput, setBrokerEnvInput] = React.useState<'Prop / Demo' | 'Live'>('Prop / Demo');

  // Backtest & Notebook state
  const [backtests, setBacktests] = React.useState<BacktestSessionItem[]>(INITIAL_BACKTESTS);
  const [newBtStrategy, setNewBtStrategy] = React.useState('');
  const [newBtSymbol, setNewBtSymbol] = React.useState('MNQ');
  const [newBtWinRate, setNewBtWinRate] = React.useState('60');
  const [newBtPf, setNewBtPf] = React.useState('2.1');

  const [notes, setNotes] = React.useState<NotebookItem[]>(INITIAL_NOTES);
  const [activeNoteId, setActiveNoteId] = React.useState<string>('note-1');

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Quick log form state
  const [newSymbol, setNewSymbol] = React.useState<SyntheticTrade['symbol']>('MNQ');
  const [newSide, setNewSide] = React.useState<SyntheticTrade['direction']>('Long');
  const [newPnl, setNewPnl] = React.useState('285');
  const [newSetup, setNewSetup] = React.useState('NY Pullback');

  const timeframeRef = React.useRef<HTMLDivElement | null>(null);
  const captureRef = React.useRef<HTMLDivElement | null>(null);
  const calendarSectionRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DAY_JOURNAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, DayJournalEntry>;
        if (parsed && typeof parsed === 'object') {
          setDayEntries((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const persistDayEntry = (date: string, entry: DayJournalEntry) => {
    setDayEntries((prev) => {
      const next = { ...prev, [date]: entry };
      try {
        window.localStorage.setItem(DAY_JOURNAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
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

  const activeTourStep = tourOpen ? TOUR_STEPS[tourStep] : null;

  const goToTourStep = (stepIndex: number) => {
    const step = TOUR_STEPS[stepIndex];
    if (!step) return;
    setTourStep(stepIndex);
    setActiveNav(step.nav);
    window.setTimeout(() => {
      if (step.target === 'calendar') {
        calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (step.target === 'capture') {
        captureRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };

  const allTrades = React.useMemo(
    () => [...SYNTHETIC_TRADES, ...customTrades],
    [customTrades],
  );

  const filteredTrades = React.useMemo(() => {
    if (timeframe === 'all' || timeframe === '90d' || timeframe === 'ytd' || timeframe === '12m') {
      return allTrades;
    }
    if (timeframe === '7d') return allTrades.filter((t) => t.date >= '2026-11-29');
    if (timeframe === '30d') return allTrades.filter((t) => t.date >= '2026-11-05');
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
  const monthCells = React.useMemo(() => getMondayFirstMonthGrid(2026, monthIndex), [monthIndex]);

  const modalDate = dayModalDate ?? selectedDate;
  const modalDayTrades = React.useMemo(
    () => allTrades.filter((t) => t.date === modalDate),
    [allTrades, modalDate],
  );
  const modalDayEntry = dayEntries[modalDate] ?? { note: '', images: [] };

  const handleDayImageUpload = (e: React.ChangeEvent<HTMLInputElement>, targetDate: string) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const cur = dayEntries[targetDate] ?? { note: '', images: [] };
          persistDayEntry(targetDate, {
            ...cur,
            images: [...cur.images, reader.result],
          });
          setToastMessage(`Added screenshot to ${targetDate}`);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRefreshBalance = React.useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 450));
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
      note: 'Logged directly in High Times Tradings.',
      account: accounts[0]?.name ?? SYNTHETIC_PROP_ACCOUNT.label,
    };
    setCustomTrades((prev) => [created, ...prev]);
    setQuickLogOpen(false);
    setToastMessage(`Logged ${created.symbol} ${created.direction} (${formatCurrency(created.netPnl, true)})`);
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;
    const startBal = Number(newAccBalance) || 50000;
    const created: TradingAccountItem = {
      id: `acc-${Date.now()}`,
      name: newAccName.trim(),
      firm: newAccFirm.trim() || 'Personal',
      type: newAccType,
      balance: startBal,
      startingBalance: startBal,
      profitTarget: Number(newAccTarget) || 3000,
      maxDrawdown: Number(newAccDd) || 2500,
      dailyLossLimit: Number(newAccDll) || 1000,
      autoSyncProvider: 'none',
    };
    setAccounts((prev) => [...prev, created]);
    setNewAccName('');
    setAddAccountOpen(false);
    setToastMessage(`Added account "${created.name}"`);
  };

  const handleConnectBroker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectBrokerModal) return;
    const provider = connectBrokerModal;
    setBrokerConnections((prev) => ({
      ...prev,
      [provider]: {
        connected: true,
        username: brokerUserInput.trim() || `${provider}_trader`,
        environment: brokerEnvInput,
        lastSynced: 'Just now · Auto-sync active',
      },
    }));
    setConnectBrokerModal(null);
    setBrokerUserInput('');
    setToastMessage(
      `${provider === 'rithmic' ? 'Rithmic' : 'Tradovate'} connected — automatic account tracking enabled`,
    );
  };

  const activeTimeframeLabel =
    timeframe === 'custom'
      ? `${customStart.slice(5)} → ${customEnd.slice(5)}`
      : TIMEFRAME_OPTIONS.find((o) => o.id === timeframe)?.label ?? 'All time';

  const searchedTrades = React.useMemo(() => {
    return filteredTrades.filter((t) => {
      if (tradeFilter === 'wins' && t.netPnl <= 0) return false;
      if (tradeFilter === 'losses' && t.netPnl >= 0) return false;
      if (tradeSearch.trim()) {
        const q = tradeSearch.toLowerCase();
        return (
          t.symbol.toLowerCase().includes(q) ||
          t.setup.toLowerCase().includes(q) ||
          t.date.includes(q)
        );
      }
      return true;
    });
  }, [filteredTrades, tradeFilter, tradeSearch]);

  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0];
  const modalBg = dark ? '#0f172a' : '#ffffff';

  return (
    <div className="flex min-h-screen flex-col">
      {/* Compact 44px Top Bar with High Times Logo */}
      <header
        style={{ height: 'auto' }}
        className="sl-topbar sticky top-0 z-50 flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-1.5 md:h-11 md:flex-nowrap md:px-4 md:py-0"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveNav('journal')}
            className="flex items-center gap-2 text-left"
          >
            <BrandMark size={24} />
            <span className="text-[11.5px] font-semibold tracking-[0.06em] uppercase">
              HIGH TIMES TRADINGS
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (tourOpen) {
                setTourOpen(false);
              } else {
                setTourOpen(true);
                goToTourStep(0);
              }
            }}
            className={cn(
              'hidden h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition sm:inline-flex',
              tourOpen
                ? 'border-current/35 bg-current/12'
                : 'border-current/12 bg-current/[0.04] hover:bg-current/10',
            )}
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
                  style={{ backgroundColor: modalBg }}
                  className="sl-popover absolute top-9 right-0 z-50 w-64 rounded-2xl border border-current/15 p-2 shadow-xl"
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
            onClick={() => setToastMessage('CSV importer ready — drag any broker CSV')}
            className="hidden h-7 items-center gap-1 rounded-full border border-current/12 bg-current/[0.04] px-2.5 text-[11px] font-medium transition hover:bg-current/10 sm:inline-flex"
          >
            <Upload className="h-3 w-3 opacity-75" />
            <span>Import CSV</span>
          </button>

          {customizerTrigger}
        </div>
      </header>

      {/* Main Shell: Left Navigation Rail + Scrollable Journal Canvas */}
      <div className="grid flex-1 grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)]">
        <aside className="sl-inspector z-20 flex flex-row items-center gap-2 overflow-x-auto border-b border-current/10 px-3 py-2.5 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-3.5">
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            style={{ backgroundColor: accentColor }}
            className={cn(
              'flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98]',
              activeTourStep?.target === 'capture' && 'ring-2 ring-white ring-offset-2',
            )}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
            <span>Log a trade</span>
          </button>

          <nav aria-label="Journal sections" className="flex flex-row gap-1 lg:mt-2 lg:flex-col">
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

          {/* Active Account Summary Footer */}
          <div className="mt-auto hidden rounded-xl border border-current/10 bg-current/[0.03] p-3 lg:block">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider uppercase opacity-55">
                Active Account
              </span>
              {(brokerConnections.rithmic.connected || brokerConnections.tradovate.connected) ? (
                <span className="h-2 w-2 rounded-full bg-emerald-500" title="Auto-sync active" />
              ) : null}
            </div>
            <div className="mt-1 truncate text-[12px] font-semibold">
              {accounts[0]?.name ?? 'No account'}
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums">
              {formatCurrency(accounts[0]?.balance ?? 0)}
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-current/10">
              <div
                className="h-full rounded-full"
                style={{ width: '95%', backgroundColor: accentColor }}
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('accounts')}
              className="mt-1.5 text-[10px] font-medium opacity-65 hover:underline hover:opacity-100"
            >
              Manage {accounts.length} accounts →
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="relative min-w-0 flex-1 p-4 sm:p-6">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-5">
            {/* Title Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[20px] font-semibold tracking-tight">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Journal'}
              </h1>
              {activeNav === 'accounts' ? (
                <button
                  type="button"
                  onClick={() => setAddAccountOpen(true)}
                  style={{ backgroundColor: accentColor }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add account
                </button>
              ) : null}
            </div>

            {/* Interactive Floating Tour Bar (walks you through actual pages & spotlights sections) */}
            <AnimatePresence>
              {tourOpen && activeTourStep ? (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  style={{ backgroundColor: modalBg }}
                  className="sl-popover sticky top-14 z-40 rounded-2xl border border-current/20 p-4 shadow-xl"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                        Interactive Tour · Step {tourStep + 1} of {TOUR_STEPS.length}
                      </div>
                      <h2 className="mt-1 text-[14px] font-semibold">{activeTourStep.title}</h2>
                      <p className="mt-1 text-[12px] opacity-75">{activeTourStep.body}</p>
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
                      Skip tour
                    </button>
                    <div className="flex items-center gap-2">
                      {tourStep > 0 ? (
                        <button
                          type="button"
                          onClick={() => goToTourStep(tourStep - 1)}
                          className="rounded-lg border border-current/15 px-2.5 py-1 text-[11px] font-medium hover:bg-current/10"
                        >
                          Back
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          if (tourStep < TOUR_STEPS.length - 1) {
                            goToTourStep(tourStep + 1);
                          } else {
                            setTourOpen(false);
                          }
                        }}
                        style={{ backgroundColor: accentColor }}
                        className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        {tourStep < TOUR_STEPS.length - 1 ? 'Next step →' : 'Finish'}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {/* ================= 1. JOURNAL (UNIFIED PERFORMANCE + CALENDAR) ================= */}
            {activeNav === 'journal' ? (
              <>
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
                            <span className="opacity-65">Active · </span>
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

                {/* Top Capture Row */}
                <div
                  ref={captureRef}
                  className={cn(
                    'grid grid-cols-1 gap-4 rounded-2xl lg:grid-cols-12',
                    activeTourStep?.target === 'capture' && 'ring-2 ring-emerald-500 ring-offset-2',
                  )}
                >
                  <div className="sl-win-secondary flex flex-col items-center justify-center rounded-2xl border border-dashed border-current/20 p-5 text-center lg:col-span-8">
                    <ImagePlus className="h-5 w-5 opacity-55" strokeWidth={1.75} />
                    <div className="mt-2 text-[13px] font-semibold">
                      Drop today&apos;s trade screenshots here
                    </div>
                    <div className="mt-0.5 text-[11.5px] opacity-65">
                      or click any calendar day below to attach chart images &amp; write your daily journal.
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDayModalDate(selectedDate)}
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
                        Auto-Sync
                      </div>
                      <div className="mt-2 text-[13px] font-semibold">
                        Rithmic &amp; Tradovate Sync
                      </div>
                      <p className="mt-0.5 text-[11.5px] opacity-65">
                        Connect once to automatically track fills &amp; balances.
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3">
                      <span className="font-mono text-[10.5px] opacity-65">
                        {brokerConnections.rithmic.connected || brokerConnections.tradovate.connected
                          ? 'Sync Active'
                          : '2 integrations ready'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveNav('accounts')}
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

                {/* Full-Width Calendar Section (Clicking any day opens Daily Journal + Trades + Images Modal) */}
                <section
                  ref={calendarSectionRef}
                  className={cn(
                    'sl-win-primary sl-win-active rounded-2xl p-4 sm:p-5',
                    activeTourStep?.target === 'calendar' && 'ring-2 ring-emerald-500 ring-offset-2',
                  )}
                >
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

                    <span className="text-[11px] opacity-65">
                      Click any day box to open its trades, journal &amp; chart images
                    </span>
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
                      const dateStr = `${calendarMonth}-${dayStr}`;
                      const summary = calendarByDate.get(dateStr);
                      const isSelected = selectedDate === dateStr;
                      const isWin = summary && summary.netPnl > 0;
                      const isLoss = summary && summary.netPnl < 0;
                      const breakevens = summary
                        ? Math.max(0, summary.tradeCount - summary.wins - summary.losses)
                        : 0;
                      const hasJournalOrImg = Boolean(
                        dayEntries[dateStr]?.note.trim() || dayEntries[dateStr]?.images.length,
                      );

                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => {
                            setSelectedDate(dateStr);
                            setDayModalDate(dateStr);
                          }}
                          className={cn(
                            'group relative flex h-[68px] flex-col items-stretch justify-between rounded-xl border p-1.5 text-left transition',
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
                            <div className="flex items-center gap-1">
                              {hasJournalOrImg ? (
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-amber-400"
                                  title="Has journal note or screenshot"
                                />
                              ) : null}
                              {summary ? (
                                <span className="font-mono text-[9.5px] tabular-nums opacity-65">
                                  {summary.tradeCount}T
                                </span>
                              ) : null}
                            </div>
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
                </section>

                {/* Equity Curve */}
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

                {/* Streak Card */}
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

            {/* ================= 2. TRADES ================= */}
            {activeNav === 'trades' ? (
              <section
                className={cn(
                  'sl-win-primary sl-win-active rounded-2xl p-4 sm:p-5',
                  activeTourStep?.target === 'trades' && 'ring-2 ring-emerald-500 ring-offset-2',
                )}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 opacity-55" />
                    <input
                      type="text"
                      value={tradeSearch}
                      onChange={(e) => setTradeSearch(e.target.value)}
                      placeholder="Filter symbol, setup, date..."
                      className="w-full rounded-xl border border-current/15 bg-current/[0.04] py-1.5 pr-3 pl-8 text-[12px] outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['all', 'wins', 'losses'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTradeFilter(f)}
                        className={cn(
                          'rounded-lg border px-2.5 py-1 text-[11px] font-medium capitalize',
                          tradeFilter === f
                            ? 'border-current/30 bg-current/12'
                            : 'border-current/10 opacity-70 hover:opacity-100',
                        )}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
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
                      {searchedTrades.map((t) => (
                        <tr key={t.id} className="hover:bg-current/[0.03]">
                          <td className="py-2 pr-3 font-mono font-semibold">
                            {t.symbol} · {t.direction} ({t.qty})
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
            ) : null}

            {/* ================= 3. ACCOUNTS (ADD + RITHMIC & TRADOVATE AUTO-SYNC) ================= */}
            {activeNav === 'accounts' ? (
              <div
                className={cn(
                  'space-y-5 rounded-2xl',
                  activeTourStep?.target === 'accounts' && 'ring-2 ring-emerald-500 ring-offset-2',
                )}
              >
                {/* Automatic Broker Connections */}
                <section className="sl-win-primary sl-win-active rounded-2xl p-4 sm:p-5">
                  <div className="mb-3">
                    <h2 className="text-[14px] font-semibold">
                      Automatic Account Tracking (Broker Sync)
                    </h2>
                    <p className="mt-0.5 text-[12px] opacity-70">
                      Connect your Rithmic or Tradovate account to stream executions, balances, and
                      prop-firm drawdown automatically without manual entry.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Rithmic Card */}
                    <div className="rounded-xl border border-current/12 bg-current/[0.03] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold">Rithmic</span>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-medium',
                                brokerConnections.rithmic.connected
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-current/10 opacity-65',
                              )}
                            >
                              {brokerConnections.rithmic.connected
                                ? 'Connected · Auto-tracking'
                                : 'Not connected'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] opacity-65">
                            Apex, Bulenox, Topstep Rithmic, TakeProfitTrader &amp; prop feeds.
                          </p>
                        </div>
                        <Link2 className="h-4 w-4 opacity-60" />
                      </div>

                      {brokerConnections.rithmic.connected ? (
                        <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3 text-[11px]">
                          <span className="font-mono opacity-75">
                            {brokerConnections.rithmic.username} ({brokerConnections.rithmic.environment})
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setToastMessage('Synced latest Rithmic fills')}
                              className="inline-flex items-center gap-1 rounded-lg border border-current/15 px-2.5 py-1 hover:bg-current/10"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Sync
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBrokerConnections((p) => ({
                                  ...p,
                                  rithmic: { ...p.rithmic, connected: false },
                                }))
                              }
                              className="text-rose-500 hover:underline"
                            >
                              Disconnect
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConnectBrokerModal('rithmic')}
                          style={{ backgroundColor: accentColor }}
                          className="mt-3 w-full rounded-xl py-2 text-[12px] font-semibold text-white transition hover:opacity-95"
                        >
                          Connect Rithmic Account
                        </button>
                      )}
                    </div>

                    {/* Tradovate Card */}
                    <div className="rounded-xl border border-current/12 bg-current/[0.03] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold">Tradovate</span>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-medium',
                                brokerConnections.tradovate.connected
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-current/10 opacity-65',
                              )}
                            >
                              {brokerConnections.tradovate.connected
                                ? 'Connected · Auto-tracking'
                                : 'Not connected'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] opacity-65">
                            Personal futures, Apex Tradovate, MyFundedFutures &amp; TopstepX.
                          </p>
                        </div>
                        <Link2 className="h-4 w-4 opacity-60" />
                      </div>

                      {brokerConnections.tradovate.connected ? (
                        <div className="mt-3 flex items-center justify-between border-t border-current/10 pt-3 text-[11px]">
                          <span className="font-mono opacity-75">
                            {brokerConnections.tradovate.username} (
                            {brokerConnections.tradovate.environment})
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setToastMessage('Synced latest Tradovate fills')}
                              className="inline-flex items-center gap-1 rounded-lg border border-current/15 px-2.5 py-1 hover:bg-current/10"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Sync
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBrokerConnections((p) => ({
                                  ...p,
                                  tradovate: { ...p.tradovate, connected: false },
                                }))
                              }
                              className="text-rose-500 hover:underline"
                            >
                              Disconnect
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConnectBrokerModal('tradovate')}
                          style={{ backgroundColor: accentColor }}
                          className="mt-3 w-full rounded-xl py-2 text-[12px] font-semibold text-white transition hover:opacity-95"
                        >
                          Connect Tradovate Account
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* Accounts List */}
                <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {accounts.map((acc) => {
                    const pnl = acc.balance - acc.startingBalance;
                    const progress = Math.min(
                      100,
                      Math.max(0, Math.round((pnl / acc.profitTarget) * 100)),
                    );
                    return (
                      <div key={acc.id} className="sl-win-secondary rounded-2xl p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-[14px] font-semibold">{acc.name}</h3>
                              <span className="rounded-full border border-current/15 px-2 py-0.5 text-[10px]">
                                {acc.type}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11.5px] opacity-65">{acc.firm}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono text-[16px] font-semibold tabular-nums">
                              {formatCurrency(acc.balance)}
                            </div>
                            <div
                              className={cn(
                                'font-mono text-[11px] tabular-nums',
                                pnl >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400',
                              )}
                            >
                              {formatCurrency(pnl, true)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3">
                          <div className="mb-1 flex justify-between text-[11px] opacity-75">
                            <span>Target Progress</span>
                            <span className="font-mono tabular-nums">
                              {formatCurrency(pnl)} / {formatCurrency(acc.profitTarget)} ({progress}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${progress}%`, backgroundColor: accentColor }}
                            />
                          </div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-current/10 pt-2 text-[11px] opacity-75">
                            <span>
                              DLL:{' '}
                              <strong className="font-mono font-semibold tabular-nums">
                                {formatCurrency(acc.dailyLossLimit)}
                              </strong>
                            </span>
                            <span>
                              Max DD:{' '}
                              <strong className="font-mono font-semibold tabular-nums">
                                {formatCurrency(acc.maxDrawdown)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </section>
              </div>
            ) : null}

            {/* ================= 4. BACKTEST JOURNAL ================= */}
            {activeNav === 'backtest' ? (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newBtStrategy.trim()) return;
                    setBacktests((prev) => [
                      {
                        id: `bt-${Date.now()}`,
                        strategy: newBtStrategy.trim(),
                        symbol: newBtSymbol,
                        sampleSize: 25,
                        winRate: Number(newBtWinRate) || 55,
                        profitFactor: Number(newBtPf) || 1.8,
                        note: 'Logged in Backtest journal.',
                      },
                      ...prev,
                    ]);
                    setNewBtStrategy('');
                    setToastMessage('Backtest session added');
                  }}
                  className="sl-win-secondary grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-5"
                >
                  <input
                    type="text"
                    value={newBtStrategy}
                    onChange={(e) => setNewBtStrategy(e.target.value)}
                    placeholder="Strategy / Model name..."
                    className="rounded-xl border border-current/15 bg-current/[0.04] px-3 py-1.5 text-[12px] sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={newBtSymbol}
                    onChange={(e) => setNewBtSymbol(e.target.value)}
                    placeholder="Symbol"
                    className="rounded-xl border border-current/15 bg-current/[0.04] px-3 py-1.5 font-mono text-[12px]"
                  />
                  <input
                    type="number"
                    value={newBtWinRate}
                    onChange={(e) => setNewBtWinRate(e.target.value)}
                    placeholder="Win %"
                    className="rounded-xl border border-current/15 bg-current/[0.04] px-3 py-1.5 font-mono text-[12px]"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: accentColor }}
                    className="rounded-xl px-3 py-1.5 text-[12px] font-semibold text-white"
                  >
                    + Add Backtest
                  </button>
                </form>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {backtests.map((bt) => (
                    <div key={bt.id} className="sl-win-primary sl-win-active rounded-2xl p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[14px] font-semibold">{bt.strategy}</h3>
                        <span className="rounded-full border border-current/15 px-2 py-0.5 font-mono text-[10.5px]">
                          {bt.symbol}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[12px]">
                        <div>
                          <div className="text-[10px] opacity-60">Sample</div>
                          <div>{bt.sampleSize} trades</div>
                        </div>
                        <div>
                          <div className="text-[10px] opacity-60">Win Rate</div>
                          <div>{bt.winRate}%</div>
                        </div>
                        <div>
                          <div className="text-[10px] opacity-60">Profit Factor</div>
                          <div>{bt.profitFactor.toFixed(2)}</div>
                        </div>
                      </div>
                      <p className="mt-2 text-[11.5px] opacity-75">{bt.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* ================= 5. NOTEBOOK ================= */}
            {activeNav === 'notebook' ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="sl-win-secondary space-y-2 rounded-2xl p-3 lg:col-span-4">
                  <button
                    type="button"
                    onClick={() => {
                      const created: NotebookItem = {
                        id: `note-${Date.now()}`,
                        category: 'Playbook',
                        title: 'Untitled Trading Note',
                        body: 'Write rules, session lessons, or chart observations...',
                        updatedAt: 'Just now',
                      };
                      setNotes((p) => [created, ...p]);
                      setActiveNoteId(created.id);
                    }}
                    style={{ backgroundColor: accentColor }}
                    className="w-full rounded-xl py-1.5 text-[12px] font-semibold text-white"
                  >
                    + New Note
                  </button>
                  {notes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setActiveNoteId(n.id)}
                      className={cn(
                        'w-full rounded-xl border p-2.5 text-left transition',
                        n.id === activeNote?.id
                          ? 'border-current/30 bg-current/10'
                          : 'border-current/8 hover:bg-current/[0.05]',
                      )}
                    >
                      <div className="text-[10px] uppercase opacity-55">{n.category}</div>
                      <div className="truncate text-[12.5px] font-semibold">{n.title}</div>
                      <div className="mt-0.5 text-[10px] opacity-60">{n.updatedAt}</div>
                    </button>
                  ))}
                </div>

                {activeNote ? (
                  <div className="sl-win-primary sl-win-active flex flex-col gap-3 rounded-2xl p-4 lg:col-span-8">
                    <input
                      type="text"
                      value={activeNote.title}
                      onChange={(e) =>
                        setNotes((prev) =>
                          prev.map((n) =>
                            n.id === activeNote.id ? { ...n, title: e.target.value } : n,
                          ),
                        )
                      }
                      className="border-b border-current/10 bg-transparent pb-2 text-[16px] font-semibold outline-none"
                    />
                    <textarea
                      rows={10}
                      value={activeNote.body}
                      onChange={(e) =>
                        setNotes((prev) =>
                          prev.map((n) =>
                            n.id === activeNote.id ? { ...n, body: e.target.value } : n,
                          ),
                        )
                      }
                      className="w-full flex-1 resize-none rounded-xl border border-current/10 bg-current/[0.02] p-3 text-[12.5px] leading-relaxed outline-none"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* ================= 6. WEEKLY DIGEST ================= */}
            {activeNav === 'digest' ? (
              <section className="sl-win-primary sl-win-active space-y-4 rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10.5px] font-semibold tracking-wider uppercase opacity-55">
                      Weekly Performance Digest
                    </div>
                    <h2 className="mt-0.5 text-[16px] font-semibold">Nov 30 – Dec 5, 2026</h2>
                  </div>
                  <span className="font-mono text-[16px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(kpis.netPnl, true)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
                    <div className="text-[11px] opacity-65">Best Setup</div>
                    <div className="mt-1 text-[14px] font-semibold">London Open Sweep</div>
                    <div className="mt-0.5 font-mono text-[11px] text-emerald-500">+$1,420.00</div>
                  </div>
                  <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
                    <div className="text-[11px] opacity-65">Rule Compliance</div>
                    <div className="mt-1 font-mono text-[14px] font-semibold">96%</div>
                    <div className="mt-0.5 text-[11px] opacity-65">0 daily max-loss breaches</div>
                  </div>
                  <div className="rounded-xl border border-current/10 bg-current/[0.03] p-3.5">
                    <div className="text-[11px] opacity-65">Focus Next Week</div>
                    <div className="mt-1 text-[13px] font-semibold">Hold runners past 1.5R</div>
                    <div className="mt-0.5 text-[11px] opacity-65">Trail 5m higher lows</div>
                  </div>
                </div>
              </section>
            ) : null}

            {/* ================= 7. DOCS ================= */}
            {activeNav === 'docs' ? (
              <section className="sl-win-primary sl-win-active space-y-4 rounded-2xl p-5">
                <h2 className="text-[16px] font-semibold">High Times Tradings Documentation</h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-current/10 bg-current/[0.03] p-4">
                    <h3 className="text-[13px] font-semibold">Rithmic &amp; Tradovate Sync</h3>
                    <p className="mt-1 text-[12px] leading-relaxed opacity-75">
                      Go to <strong>Accounts</strong> and click Connect on Rithmic or Tradovate.
                      Once linked, new closed executions, fees, and prop drawdown metrics sync
                      automatically.
                    </p>
                  </div>
                  <div className="rounded-xl border border-current/10 bg-current/[0.03] p-4">
                    <h3 className="text-[13px] font-semibold">Daily Calendar Journals</h3>
                    <p className="mt-1 text-[12px] leading-relaxed opacity-75">
                      Click any box on the <strong>Journal Calendar</strong> to view that day&apos;s
                      trades, record post-session notes, and attach annotated chart screenshots.
                    </p>
                  </div>
                </div>
              </section>
            ) : null}
          </div>
        </main>
      </div>

      {/* ================= DAILY CALENDAR POPUP (TRADES + JOURNAL + IMAGE UPLOAD) ================= */}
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
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(dayModalDate);
                      setDayModalDate(null);
                      setQuickLogOpen(true);
                    }}
                    style={{ backgroundColor: accentColor }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Plus className="h-3 w-3" />
                    Log trade
                  </button>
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
                {/* 1. Day's Trades */}
                <div>
                  <div className="mb-2 text-[11.5px] font-semibold">
                    Trades ({modalDayTrades.length})
                  </div>
                  {modalDayTrades.length > 0 ? (
                    <div className="space-y-1.5">
                      {modalDayTrades.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl border border-current/10 bg-current/[0.03] px-3 py-2 text-[12px]"
                        >
                          <div>
                            <div className="font-mono font-semibold">
                              {t.symbol} · {t.direction} ({t.qty})
                            </div>
                            <div className="text-[10.5px] opacity-65">
                              {t.setup} · {t.time} · {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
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
                    <div className="rounded-xl border border-dashed border-current/15 p-3 text-[11.5px] opacity-65">
                      No trades logged on {dayModalDate}.
                    </div>
                  )}
                </div>

                {/* 2. Daily Journal Entry */}
                <div>
                  <label
                    htmlFor="day-journal-note"
                    className="mb-1.5 block text-[11.5px] font-semibold"
                  >
                    Daily Journal &amp; Reflections
                  </label>
                  <textarea
                    id="day-journal-note"
                    rows={4}
                    value={modalDayEntry.note}
                    onChange={(e) =>
                      persistDayEntry(dayModalDate, {
                        ...modalDayEntry,
                        note: e.target.value,
                      })
                    }
                    placeholder="How did you execute today? What worked, what broke rules?"
                    className="w-full resize-none rounded-xl border border-current/15 bg-current/[0.03] p-3 text-[12px] leading-relaxed outline-none focus:border-current/35"
                  />
                </div>

                {/* 3. Daily Chart Screenshots */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold">
                      Chart Screenshots ({modalDayEntry.images.length})
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-current/15 bg-current/[0.04] px-2.5 py-1 text-[11px] font-medium hover:bg-current/10">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Add Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => handleDayImageUpload(e, dayModalDate)}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {modalDayEntry.images.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      {modalDayEntry.images.map((src, idx) => (
                        <div
                          key={idx}
                          className="group relative overflow-hidden rounded-xl border border-current/15"
                        >
                          <img
                            src={src}
                            alt={`Chart for ${dayModalDate} #${idx + 1}`}
                            className="h-36 w-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Remove image"
                            onClick={() =>
                              persistDayEntry(dayModalDate, {
                                ...modalDayEntry,
                                images: modalDayEntry.images.filter((_, i) => i !== idx),
                              })
                            }
                            className="absolute top-1.5 right-1.5 rounded-lg bg-black/70 p-1 text-white opacity-80 hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-current/15 p-4 text-center text-[11.5px] opacity-65">
                      Attach chart markups for {dayModalDate} using “Add Image” above.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      {/* ================= QUICK LOG TRADE MODAL ================= */}
      <AnimatePresence>
        {quickLogOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <motion.form
              onSubmit={handleLogQuickTrade}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover w-full max-w-md rounded-2xl border border-current/15 p-5 shadow-2xl"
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

      {/* ================= ADD ACCOUNT MODAL ================= */}
      <AnimatePresence>
        {addAccountOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <motion.form
              onSubmit={handleAddAccount}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover w-full max-w-md rounded-2xl border border-current/15 p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-current/10 pb-3">
                <h2 className="text-[14px] font-semibold">Add Trading Account</h2>
                <button
                  type="button"
                  onClick={() => setAddAccountOpen(false)}
                  className="rounded-lg p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="col-span-2 text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Account Name</span>
                  <input
                    type="text"
                    required
                    value={newAccName}
                    onChange={(e) => setNewAccName(e.target.value)}
                    placeholder="e.g., Apex 100K PA #2"
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Firm / Broker</span>
                  <input
                    type="text"
                    value={newAccFirm}
                    onChange={(e) => setNewAccFirm(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Type</span>
                  <select
                    value={newAccType}
                    onChange={(e) => setNewAccType(e.target.value as TradingAccountItem['type'])}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
                  >
                    <option value="Prop Eval">Prop Eval</option>
                    <option value="Funded">Funded</option>
                    <option value="Personal">Personal</option>
                  </select>
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Starting Balance ($)</span>
                  <input
                    type="number"
                    value={newAccBalance}
                    onChange={(e) => setNewAccBalance(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Profit Target ($)</span>
                  <input
                    type="number"
                    value={newAccTarget}
                    onChange={(e) => setNewAccTarget(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Daily Loss Limit (DLL $)</span>
                  <input
                    type="number"
                    value={newAccDll}
                    onChange={(e) => setNewAccDll(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
                  />
                </label>
                <label className="text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Max Drawdown ($)</span>
                  <input
                    type="number"
                    value={newAccDd}
                    onChange={(e) => setNewAccDd(e.target.value)}
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 font-mono text-[12px]"
                  />
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddAccountOpen(false)}
                  className="rounded-xl border border-current/15 px-3.5 py-1.5 text-[12px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor }}
                  className="rounded-xl px-4 py-1.5 text-[12px] font-semibold text-white"
                >
                  Create Account
                </button>
              </div>
            </motion.form>
          </div>
        ) : null}
      </AnimatePresence>

      {/* ================= CONNECT RITHMIC / TRADOVATE MODAL ================= */}
      <AnimatePresence>
        {connectBrokerModal ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <motion.form
              onSubmit={handleConnectBroker}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              style={{ backgroundColor: modalBg }}
              className="sl-popover w-full max-w-md rounded-2xl border border-current/15 p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-current/10 pb-3">
                <h2 className="text-[14px] font-semibold">
                  Connect {connectBrokerModal === 'rithmic' ? 'Rithmic' : 'Tradovate'} Auto-Sync
                </h2>
                <button
                  type="button"
                  onClick={() => setConnectBrokerModal(null)}
                  className="rounded-lg p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3">
                <label className="block text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">
                    {connectBrokerModal === 'rithmic' ? 'Rithmic User ID' : 'Tradovate Username'}
                  </span>
                  <input
                    type="text"
                    required
                    value={brokerUserInput}
                    onChange={(e) => setBrokerUserInput(e.target.value)}
                    placeholder={
                      connectBrokerModal === 'rithmic' ? 'APEX_123456' : 'trader_username'
                    }
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-3 py-2 text-[12px]"
                  />
                </label>
                <label className="block text-[11px]">
                  <span className="mb-1 block font-medium opacity-70">Environment</span>
                  <select
                    value={brokerEnvInput}
                    onChange={(e) =>
                      setBrokerEnvInput(e.target.value as 'Prop / Demo' | 'Live')
                    }
                    className="w-full rounded-xl border border-current/15 bg-current/[0.04] px-2.5 py-2 text-[12px]"
                  >
                    <option value="Prop / Demo">Prop / Demo</option>
                    <option value="Live">Live</option>
                  </select>
                </label>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConnectBrokerModal(null)}
                  className="rounded-xl border border-current/15 px-3.5 py-1.5 text-[12px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor }}
                  className="rounded-xl px-4 py-1.5 text-[12px] font-semibold text-white"
                >
                  Enable Auto-Sync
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
            style={{ backgroundColor: modalBg }}
            className="sl-popover fixed right-5 bottom-5 z-50 rounded-xl border border-current/15 px-3.5 py-2 text-[12px] font-medium shadow-lg"
          >
            {toastMessage}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
