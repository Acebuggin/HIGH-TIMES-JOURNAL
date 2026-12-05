'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CalendarDays,
  Camera,
  ClipboardList,
  Gauge,
  LayoutDashboard,
  Lock,
  Maximize2,
  Minimize2,
  Settings,
  Wallet,
} from 'lucide-react';
import { BrandMark } from '@/components/brand';
import { Badge } from '@/components/ui';
import { cn, money, pct, pnlClass } from '@/lib/utils';

type AccountId = 'all' | 'evaluation' | 'funded' | 'personal';
type RangeId = '30d' | '90d' | 'ytd';
type SectionId = 'overview' | 'calendar' | 'ledger' | 'analytics';

type DemoTrade = {
  id: string;
  date: string;
  time: string;
  account: Exclude<AccountId, 'all'>;
  symbol: string;
  side: 'Long' | 'Short';
  quantity: number;
  entry: number;
  exit: number;
  net: number;
  r: number | null;
  strategy: string;
  grade: 'A' | 'B' | 'C';
  duration: string;
  screenshots: number;
  note: string;
};

type DemoTradeFixture = Omit<DemoTrade, 'net'>;

const ACCOUNTS: { id: AccountId; label: string; detail: string }[] = [
  { id: 'all', label: 'All accounts', detail: '3 books' },
  { id: 'evaluation', label: 'Evaluation 50K', detail: 'Simulated eval' },
  { id: 'funded', label: 'Funded 150K', detail: 'Simulated funded' },
  { id: 'personal', label: 'Personal', detail: 'Simulated live' },
];

const RANGES: { id: RangeId; label: string; starts: string }[] = [
  { id: '30d', label: '30D', starts: '2026-10-30' },
  { id: '90d', label: '90D', starts: '2026-08-30' },
  { id: 'ytd', label: 'YTD', starts: '2026-01-01' },
];

const FIXTURES: DemoTradeFixture[] = [
  {
    id: 'd01',
    date: '2026-09-09',
    time: '09:48 AM',
    account: 'evaluation',
    symbol: 'NQ',
    side: 'Long',
    quantity: 1,
    entry: 24812.25,
    exit: 24874.25,
    r: 2.4,
    strategy: 'Opening drive',
    grade: 'A',
    duration: '18m',
    screenshots: 2,
    note: 'Held the first pullback above VWAP and scaled at the prior high.',
  },
  {
    id: 'd02',
    date: '2026-09-17',
    time: '10:26 AM',
    account: 'funded',
    symbol: 'ES',
    side: 'Short',
    quantity: 2,
    entry: 6724.5,
    exit: 6719.75,
    r: 1.3,
    strategy: 'Failed breakout',
    grade: 'B',
    duration: '24m',
    screenshots: 1,
    note: 'Rejected the overnight high; covered into the first support shelf.',
  },
  {
    id: 'd03',
    date: '2026-09-25',
    time: '11:04 AM',
    account: 'personal',
    symbol: 'MNQ',
    side: 'Long',
    quantity: 3,
    entry: 24905,
    exit: 24889,
    r: -0.9,
    strategy: 'Trend continuation',
    grade: 'C',
    duration: '12m',
    screenshots: 0,
    note: 'Entered into a stalled tape and honoured the stop without adding.',
  },
  {
    id: 'd04',
    date: '2026-10-02',
    time: '09:41 AM',
    account: 'evaluation',
    symbol: 'NQ',
    side: 'Short',
    quantity: 1,
    entry: 25024,
    exit: 24958.5,
    r: 2.1,
    strategy: 'Opening drive',
    grade: 'A',
    duration: '21m',
    screenshots: 3,
    note: 'Opening sweep failed; short from the reclaim with risk above the wick.',
  },
  {
    id: 'd05',
    date: '2026-10-08',
    time: '10:12 AM',
    account: 'funded',
    symbol: 'GC',
    side: 'Long',
    quantity: 1,
    entry: 4032.8,
    exit: 4020.4,
    r: -1,
    strategy: 'Range fade',
    grade: 'C',
    duration: '31m',
    screenshots: 1,
    note: 'Range low gave way; the setup was invalidated and the stop was respected.',
  },
  {
    id: 'd06',
    date: '2026-10-14',
    time: '08:35 AM',
    account: 'personal',
    symbol: 'EURUSD',
    side: 'Long',
    quantity: 0.5,
    entry: 1.0842,
    exit: 1.0904,
    r: 1.8,
    strategy: 'Trend continuation',
    grade: 'B',
    duration: '1h 06m',
    screenshots: 2,
    note: 'Held the London pullback with the higher-timeframe trend intact.',
  },
  {
    id: 'd07',
    date: '2026-10-21',
    time: '09:52 AM',
    account: 'evaluation',
    symbol: 'CL',
    side: 'Short',
    quantity: 1,
    entry: 71.42,
    exit: 70.8,
    r: 1.6,
    strategy: 'Failed breakout',
    grade: 'A',
    duration: '27m',
    screenshots: 1,
    note: 'Crude failed at the prior session high and sold off through VWAP.',
  },
  {
    id: 'd08',
    date: '2026-10-29',
    time: '10:18 AM',
    account: 'funded',
    symbol: 'ES',
    side: 'Long',
    quantity: 2,
    entry: 6688.25,
    exit: 6703.25,
    r: 2.2,
    strategy: 'Opening drive',
    grade: 'A',
    duration: '33m',
    screenshots: 3,
    note: 'Waited for the opening range expansion and added on the second higher low.',
  },
  {
    id: 'd09',
    date: '2026-11-03',
    time: '09:44 AM',
    account: 'evaluation',
    symbol: 'NQ',
    side: 'Long',
    quantity: 1,
    entry: 25540,
    exit: 25519,
    r: -1,
    strategy: 'Range fade',
    grade: 'C',
    duration: '16m',
    screenshots: 0,
    note: 'Faded strength without a reclaim; stopped below the opening range.',
  },
  {
    id: 'd10',
    date: '2026-11-05',
    time: '10:07 AM',
    account: 'funded',
    symbol: 'MES',
    side: 'Short',
    quantity: 3,
    entry: 6812.25,
    exit: 6806.75,
    r: 1.1,
    strategy: 'Failed breakout',
    grade: 'B',
    duration: '19m',
    screenshots: 1,
    note: 'Small size, clear invalidation, partial at the first target.',
  },
  {
    id: 'd11',
    date: '2026-11-10',
    time: '11:02 AM',
    account: 'evaluation',
    symbol: 'GC',
    side: 'Long',
    quantity: 1,
    entry: 4088.6,
    exit: 4116.2,
    r: 2.8,
    strategy: 'Trend continuation',
    grade: 'A',
    duration: '41m',
    screenshots: 3,
    note: 'Held the continuation above the prior day high; trailed under structure.',
  },
  {
    id: 'd12',
    date: '2026-11-12',
    time: '08:28 AM',
    account: 'personal',
    symbol: 'BTCUSD',
    side: 'Long',
    quantity: 0.15,
    entry: 103420,
    exit: 104118,
    r: 1.7,
    strategy: 'Opening drive',
    grade: 'B',
    duration: '2h 14m',
    screenshots: 2,
    note: 'Acceptance above the weekly level; reduced before the midday chop.',
  },
  {
    id: 'd13',
    date: '2026-11-17',
    time: '09:38 AM',
    account: 'funded',
    symbol: 'NQ',
    side: 'Short',
    quantity: 1,
    entry: 25780,
    exit: 25793,
    r: -0.8,
    strategy: 'Range fade',
    grade: 'C',
    duration: '14m',
    screenshots: 0,
    note: 'The range held and the short was covered at the defined stop.',
  },
  {
    id: 'd14',
    date: '2026-11-18',
    time: '09:51 AM',
    account: 'evaluation',
    symbol: 'ES',
    side: 'Long',
    quantity: 2,
    entry: 6872.5,
    exit: 6893.25,
    r: 2.0,
    strategy: 'Opening drive',
    grade: 'A',
    duration: '26m',
    screenshots: 2,
    note: 'Clean opening range break with volume expansion and an orderly pullback.',
  },
  {
    id: 'd15',
    date: '2026-11-18',
    time: '10:32 AM',
    account: 'funded',
    symbol: 'MNQ',
    side: 'Short',
    quantity: 2,
    entry: 25744,
    exit: 25731.5,
    r: 0.9,
    strategy: 'Failed breakout',
    grade: 'B',
    duration: '11m',
    screenshots: 1,
    note: 'Quick rejection from the high; closed into the first demand shelf.',
  },
  {
    id: 'd16',
    date: '2026-11-21',
    time: '10:44 AM',
    account: 'personal',
    symbol: 'CL',
    side: 'Long',
    quantity: 1,
    entry: 69.85,
    exit: 69.64,
    r: -0.7,
    strategy: 'Range fade',
    grade: 'C',
    duration: '22m',
    screenshots: 0,
    note: 'Mid-range entry lacked an edge; the stop was honoured without averaging down.',
  },
  {
    id: 'd17',
    date: '2026-11-24',
    time: '09:37 AM',
    account: 'funded',
    symbol: 'NQ',
    side: 'Long',
    quantity: 2,
    entry: 25912,
    exit: 25957,
    r: 1.9,
    strategy: 'Trend continuation',
    grade: 'A',
    duration: '29m',
    screenshots: 2,
    note: 'Higher low above VWAP; held through the first distribution attempt.',
  },
  {
    id: 'd18',
    date: '2026-11-28',
    time: '10:09 AM',
    account: 'evaluation',
    symbol: 'ES',
    side: 'Short',
    quantity: 1,
    entry: 6901.25,
    exit: 6983.25,
    r: 1.2,
    strategy: 'Failed breakout',
    grade: 'B',
    duration: '17m',
    screenshots: 1,
    note: 'Late-session rejection; size reduced into the close.',
  },
];

// Contract values let the displayed P&L be derived from the same entry, exit,
// side and quantity the visitor sees. The demo has no commissions, so its
// synthetic net result equals the price-derived gross result by design.
const CONTRACT_VALUE: Record<string, number> = {
  NQ: 20,
  MNQ: 2,
  ES: 50,
  MES: 5,
  GC: 100,
  CL: 1000,
  EURUSD: 100000,
  BTCUSD: 1,
};

function pnlFor(trade: DemoTradeFixture): number {
  const direction = trade.side === 'Long' ? 1 : -1;
  const pointValue = CONTRACT_VALUE[trade.symbol] ?? 1;
  return Math.round((trade.exit - trade.entry) * direction * trade.quantity * pointValue);
}

const TRADES: DemoTrade[] = FIXTURES.map((trade) => ({ ...trade, net: pnlFor(trade) }));

const MONTH_START = new Date(Date.UTC(2026, 10, 1));
const MONTH_LABEL = 'November 2026';
const DEFAULT_DAY = '2026-11-18';
const MONTH_DAYS = 30;
const FIRST_WEEKDAY = MONTH_START.getUTCDay();

function inRange(trade: DemoTrade, account: AccountId, range: RangeId): boolean {
  const starts = RANGES.find((item) => item.id === range)?.starts ?? RANGES[0].starts;
  const accountMatch = account === 'all' || trade.account === account;
  return accountMatch && trade.date >= starts;
}

function dayKey(day: number): string {
  return `2026-11-${String(day).padStart(2, '0')}`;
}

function shortDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function metricSummary(trades: DemoTrade[]) {
  const wins = trades.filter((trade) => trade.net > 0);
  const losses = trades.filter((trade) => trade.net < 0);
  const net = trades.reduce((sum, trade) => sum + trade.net, 0);
  const grossProfit = wins.reduce((sum, trade) => sum + trade.net, 0);
  const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.net, 0));
  const winRate = wins.length + losses.length > 0 ? wins.length / (wins.length + losses.length) : null;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null;
  const expectancy = trades.length > 0 ? net / trades.length : null;
  let equity = 0;
  let peak = 0;
  let maxDrawdown = 0;
  for (const trade of [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))) {
    equity += trade.net;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak - equity);
  }
  return {
    wins: wins.length,
    losses: losses.length,
    net,
    grossProfit,
    grossLoss,
    winRate,
    profitFactor,
    expectancy,
    maxDrawdown,
    count: trades.length,
  };
}

function EquityPreview({ trades }: { trades: DemoTrade[] }) {
  const ordered = [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  let running = 0;
  const points = ordered.map((trade) => {
    running += trade.net;
    return running;
  });
  if (points.length < 2) {
    return (
      <div className="flex h-[112px] items-center justify-center text-[11.5px] text-[color:var(--color-muted-dim)]">
        Not enough trades in this selection to draw a curve.
      </div>
    );
  }
  const min = Math.min(0, ...points);
  const max = Math.max(0, ...points);
  const span = max - min || 1;
  const coords = points.map((value, index) => {
    const x = (index / (points.length - 1)) * 520;
    const y = 82 - ((value - min) / span) * 68;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const line = `M ${coords.join(' L ')}`;
  const area = `${line} L 520 86 L 0 86 Z`;
  return (
    <div className="h-[112px] w-full">
      <svg viewBox="0 0 520 92" className="h-full w-full" role="img" aria-label="Synthetic equity curve">
        <defs>
          <linearGradient id="demo-equity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-blue-500)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--color-blue-500)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[24, 50, 76].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="520"
            y2={y}
            stroke="var(--color-chart-grid)"
            strokeWidth="1"
            strokeDasharray="2 5"
          />
        ))}
        <path d={area} fill="url(#demo-equity-fill)" />
        <path d={line} fill="none" stroke="var(--color-blue-400)" strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="0" y1="86" x2="520" y2="86" stroke="var(--color-chart-grid)" />
      </svg>
    </div>
  );
}

function Ring({ value }: { value: number | null }) {
  const percent = value == null ? 0 : Math.round(value * 100);
  return (
    <div
      className="relative grid h-[108px] w-[108px] place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--color-gain) 0 ${percent}%, var(--color-line) ${percent}% 100%)`,
      }}
      role="img"
      aria-label={value == null ? 'Win rate unavailable' : `Win rate ${percent} percent`}
    >
      <div className="grid h-[84px] w-[84px] place-items-center rounded-full bg-[color:var(--color-panel)] text-center backdrop-blur-md">
        <div>
          <p className="font-mono text-[22px] font-semibold tracking-tight text-[color:var(--color-ink)]">
            {value == null ? '—' : `${percent}%`}
          </p>
          <p className="mt-0.5 text-[9px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
            win rate
          </p>
        </div>
      </div>
    </div>
  );
}

export function DemoTerminal() {
  const [account, setAccount] = useState<AccountId>('all');
  const [range, setRange] = useState<RangeId>('90d');
  const [selectedDay, setSelectedDay] = useState(DEFAULT_DAY);
  const [selectedTradeId, setSelectedTradeId] = useState('d14');
  const [section, setSection] = useState<SectionId>('overview');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [fullscreen]);

  const filtered = useMemo(
    () =>
      TRADES.filter((trade) => inRange(trade, account, range)).sort(
        (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)
      ),
    [account, range]
  );
  const summary = useMemo(() => metricSummary(filtered), [filtered]);
  const dayTrades = useMemo(() => filtered.filter((trade) => trade.date === selectedDay), [filtered, selectedDay]);
  const selectedTrade = filtered.find((trade) => trade.id === selectedTradeId) ?? dayTrades[0] ?? filtered[0] ?? null;

  const dayTotals = useMemo(() => {
    const map = new Map<string, { net: number; count: number }>();
    for (const trade of filtered) {
      const current = map.get(trade.date) ?? { net: 0, count: 0 };
      current.net += trade.net;
      current.count += 1;
      map.set(trade.date, current);
    }
    return map;
  }, [filtered]);

  const strategyRows = useMemo(() => {
    const map = new Map<string, { net: number; count: number }>();
    for (const trade of filtered) {
      const current = map.get(trade.strategy) ?? { net: 0, count: 0 };
      current.net += trade.net;
      current.count += 1;
      map.set(trade.strategy, current);
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, ...value }))
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))
      .slice(0, 4);
  }, [filtered]);

  function chooseAccount(next: AccountId) {
    const nextTrades = TRADES.filter((trade) => inRange(trade, next, range));
    const nextDay = nextTrades.find((trade) => trade.date === selectedDay)?.date ?? nextTrades[0]?.date ?? DEFAULT_DAY;
    setAccount(next);
    setSelectedDay(nextDay);
    const first = nextTrades.find((trade) => trade.date === nextDay) ?? nextTrades[0];
    setSelectedTradeId(first?.id ?? 'd14');
  }

  function chooseRange(next: RangeId) {
    const nextTrades = TRADES.filter((trade) => inRange(trade, account, next));
    const nextDay = nextTrades.find((trade) => trade.date === selectedDay)?.date ?? nextTrades[0]?.date ?? DEFAULT_DAY;
    setRange(next);
    setSelectedDay(nextDay);
    const first = nextTrades.find((trade) => trade.date === nextDay) ?? nextTrades[0];
    setSelectedTradeId(first?.id ?? 'd14');
  }

  function selectDay(date: string) {
    setSelectedDay(date);
    const first = filtered.find((trade) => trade.date === date);
    setSelectedTradeId(first?.id ?? '');
  }

  const maxStrategy = Math.max(1, ...strategyRows.map((row) => Math.abs(row.net)));
  const railItems: { id: SectionId; label: string; icon: typeof LayoutDashboard; href: string }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, href: '#demo-overview' },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays, href: '#demo-calendar' },
    { id: 'ledger', label: 'Ledger', icon: ClipboardList, href: '#demo-ledger' },
    { id: 'analytics', label: 'Analytics', icon: Gauge, href: '#demo-analytics' },
  ];

  return (
    <div
      className={cn(
        'overflow-hidden',
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[color:var(--color-canvas)] backdrop-blur-2xl'
          : 'surface rounded-[10px] border border-[color:var(--color-line)] bg-[color:var(--color-panel)]'
      )}
    >
      <div className={cn('flex', fullscreen ? 'min-h-0 flex-1' : 'min-h-[640px]')}>
        <nav
          aria-label="Demo sections"
          className="hidden w-[52px] shrink-0 flex-col items-center border-r border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] py-2 backdrop-blur-xl sm:flex"
        >
          <BrandMark size={26} />
          <div className="mt-4 flex flex-col items-center gap-1.5">
            {railItems.map((item) => {
              const active = section === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setSection(item.id)}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative grid h-9 w-9 place-items-center rounded-md transition-colors',
                    active
                      ? 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-muted-dim)] hover:bg-[color:var(--color-panel)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  {active ? (
                    <span className="absolute -left-[7px] h-5 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                  ) : null}
                  <item.icon size={16} />
                </a>
              );
            })}
          </div>
          <div className="mt-auto flex flex-col gap-2 pb-2 text-[color:var(--color-muted-dim)]">
            <span title="Screenshots" className="grid h-8 w-8 place-items-center">
              <Camera size={14} />
            </span>
            <span title="Accounts" className="grid h-8 w-8 place-items-center">
              <Wallet size={14} />
            </span>
            <span title="Settings" className="grid h-8 w-8 place-items-center">
              <Settings size={14} />
            </span>
          </div>
        </nav>

        <aside className="hidden w-[216px] shrink-0 flex-col border-r border-[color:var(--color-line-soft)] bg-[color:var(--color-sidebar)] backdrop-blur-xl md:flex">
          <div className="flex h-14 items-center border-b border-[color:var(--color-line-soft)] px-3">
            <div>
              <p className="text-[12px] font-semibold text-[color:var(--color-ink)]">Command</p>
              <p className="mt-0.5 text-[9.5px] text-[color:var(--color-muted-dim)]">Synthetic workspace</p>
            </div>
          </div>
          <nav aria-label="Demo contextual navigation" className="space-y-0.5 px-2 py-3">
            {railItems.map((item) => {
              const active = section === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-8 items-center gap-2 rounded-md px-2.5 text-[12px] transition-colors',
                    active
                      ? 'bg-[color:var(--color-accent-soft)]/60 text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-muted)] hover:bg-[color:var(--color-panel)]/60 hover:text-[color:var(--color-ink)]'
                  )}
                >
                  {active ? (
                    <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-[color:var(--color-blue-400)]" />
                  ) : null}
                  <item.icon
                    size={13}
                    className={active ? 'text-[color:var(--color-blue-300)]' : 'text-[color:var(--color-muted-dim)]'}
                  />
                  {item.label}
                </a>
              );
            })}
          </nav>
          <div className="mx-2 border-t border-[color:var(--color-line-soft)] pt-2">
            <p className="px-2.5 text-[9px] font-semibold uppercase tracking-[0.13em] text-[color:var(--color-muted-dim)]">
              Account
            </p>
            <div className="mt-1 space-y-0.5">
              {ACCOUNTS.slice(1).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => chooseAccount(item.id)}
                  aria-pressed={account === item.id}
                  className={cn(
                    'flex h-7 w-full items-center justify-between rounded px-2.5 text-left text-[10.5px]',
                    account === item.id
                      ? 'bg-[color:var(--color-accent-soft)]/50 text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="font-mono text-[8.5px] text-[color:var(--color-muted-dim)]">{item.detail}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-auto border-t border-[color:var(--color-line-soft)] p-3">
            <Link href="/register" className="text-[11px] font-medium text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
              Start a real journal →
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] px-4 backdrop-blur-xl">
            <div className="flex min-w-0 items-center gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
              <span className="hidden sm:inline">Demo</span>
              <span className="hidden sm:inline">/</span>
              <span className="truncate text-[color:var(--color-ink)]">Command Center</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="warn">Synthetic · read-only</Badge>
              <button
                type="button"
                onClick={() => setFullscreen((value) => !value)}
                aria-label={fullscreen ? 'Exit fullscreen demo' : 'Enter fullscreen demo'}
                title={fullscreen ? 'Exit fullscreen (Esc)' : 'Immersive fullscreen'}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-2.5 text-[11px] font-medium text-[color:var(--color-ink)] transition-colors hover:bg-[color:var(--color-panel-hover)]"
              >
                {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                <span className="hidden sm:inline">{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span>
              </button>
              <Link
                href="/register"
                className="hidden h-8 items-center rounded-md bg-[color:var(--color-blue-500)] px-3 text-[11px] font-medium text-white hover:bg-[#1d4ed8] sm:inline-flex"
              >
                Start free trial
              </Link>
            </div>
          </header>

          <div className={cn('overflow-y-auto p-3 sm:p-4', fullscreen ? 'flex-1' : 'max-h-[760px]')}>
            <div id="demo-overview" className="scroll-mt-4">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[color:var(--color-line-soft)] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[20px] font-semibold tracking-tight text-[color:var(--color-ink)]">Command Center</h2>
                    <Badge tone="info">Demo</Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">
                    Synthetic account data · nothing is saved · no customer records
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {ACCOUNTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => chooseAccount(item.id)}
                      aria-pressed={account === item.id}
                      className={cn(
                        'h-7 rounded border px-2 text-[10px] transition-colors',
                        account === item.id
                          ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-accent-soft)]/50 text-[color:var(--color-ink)]'
                          : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                      )}
                    >
                      {item.id === 'all' ? 'All' : item.label.replace(' 150K', '').replace(' 50K', '')}
                    </button>
                  ))}
                  <span className="mx-1 h-4 w-px bg-[color:var(--color-line)]" />
                  {RANGES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => chooseRange(item.id)}
                      aria-pressed={range === item.id}
                      className={cn(
                        'h-7 rounded border px-2 font-mono text-[10px] transition-colors',
                        range === item.id
                          ? 'border-[color:var(--color-blue-500)]/50 bg-[color:var(--color-accent-soft)]/50 text-[color:var(--color-ink)]'
                          : 'border-[color:var(--color-line)] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
                {[
                  { label: 'Synthetic P&L', value: money(summary.net, 'USD', true), tone: 'pnl' },
                  { label: 'Win rate', value: pct(summary.winRate), tone: 'neutral' },
                  { label: 'Profit factor', value: summary.profitFactor == null ? '—' : summary.profitFactor.toFixed(2), tone: 'neutral' },
                  { label: 'Expectancy', value: summary.expectancy == null ? '—' : money(summary.expectancy, 'USD', true), tone: 'pnl' },
                  { label: 'Max drawdown', value: money(-summary.maxDrawdown, 'USD'), tone: 'loss' },
                ].map((item) => (
                  <div key={item.label} className="surface rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-panel)] p-2.5">
                    <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                      {item.label}
                    </p>
                    <p
                      className={cn(
                        'mt-1 font-mono text-[16px] font-semibold tracking-tight',
                        item.tone === 'pnl'
                          ? pnlClass(summary.net)
                          : item.tone === 'loss'
                            ? 'text-[color:var(--color-loss)]'
                            : 'text-[color:var(--color-ink)]'
                      )}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 grid gap-3 xl:grid-cols-[1.45fr_1fr]">
              <div className="space-y-3">
                <section className="surface rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">Equity curve</h3>
                      <p className="mt-0.5 text-[10px] text-[color:var(--color-muted)]">
                        Realised net P&amp;L · {summary.count} synthetic trades
                      </p>
                    </div>
                    <span className={cn('font-mono text-[12px]', pnlClass(summary.net))}>
                      {money(summary.net, 'USD', true)}
                    </span>
                  </div>
                  <EquityPreview trades={filtered} />
                  <p className="border-t border-[color:var(--color-line-soft)] pt-2 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
                    The curve reflects only the filtered synthetic trades above. No market data, candles or MAE/MFE
                    are inferred.
                  </p>
                </section>

                <section id="demo-calendar" className="surface scroll-mt-4 rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] pb-2.5">
                    <div>
                      <h3 className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">Trading calendar</h3>
                      <p className="mt-0.5 text-[10px] text-[color:var(--color-muted)]">
                        {MONTH_LABEL} · select any day to inspect it
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[9.5px] text-[color:var(--color-muted-dim)]">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-gain)]" /> gain
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-loss)]" /> loss
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-7 gap-1">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => (
                      <div key={label} className="py-1 text-center text-[8.5px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
                        {label}
                      </div>
                    ))}
                    {Array.from({ length: FIRST_WEEKDAY }).map((_, index) => (
                      <div key={`blank-${index}`} />
                    ))}
                    {Array.from({ length: MONTH_DAYS }).map((_, index) => {
                      const day = index + 1;
                      const key = dayKey(day);
                      const total = dayTotals.get(key);
                      const selected = selectedDay === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => selectDay(key)}
                          aria-pressed={selected}
                          aria-label={`${shortDate(key)}${total ? `, ${money(total.net, 'USD', true)}, ${total.count} ${total.count === 1 ? 'trade' : 'trades'}` : ', no trades'}`}
                          className={cn(
                            'flex h-[52px] min-w-0 flex-col overflow-hidden rounded border p-1 text-left transition-colors',
                            selected
                              ? 'border-[color:var(--color-blue-400)] bg-[color:var(--color-accent-soft)]/35'
                              : 'border-[color:var(--color-line-soft)] hover:border-[color:var(--color-line-strong)]',
                            total && total.net > 0 && !selected && 'bg-[color:var(--color-gain)]/[0.055]',
                            total && total.net < 0 && !selected && 'bg-[color:var(--color-loss)]/[0.055]'
                          )}
                        >
                          <span className="flex w-full items-center justify-between text-[8.5px] text-[color:var(--color-muted-dim)]">
                            {day}
                            {total ? <span className="h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]" /> : null}
                          </span>
                          {total ? (
                            <>
                              <span className={cn('mt-auto w-full truncate font-mono text-[8.5px] sm:text-[9.5px]', pnlClass(total.net))}>
                                {money(total.net, 'USD', true)}
                              </span>
                              <span className="text-[8px] text-[color:var(--color-muted-dim)]">{total.count}t</span>
                            </>
                          ) : (
                            <span className="mt-auto text-[8px] text-[color:var(--color-muted-dim)]">—</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="space-y-3">
                <section id="demo-analytics" className="surface scroll-mt-4 rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-3.5">
                  <div className="flex items-start justify-between gap-2 border-b border-[color:var(--color-line-soft)] pb-2.5">
                    <div>
                      <h3 className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">Performance snapshot</h3>
                      <p className="mt-0.5 text-[10px] text-[color:var(--color-muted)]">Synthetic · sample sizes shown</p>
                    </div>
                    <BarChart3 size={14} className="text-[color:var(--color-blue-300)]" />
                  </div>
                  <div className="mt-3 flex items-center gap-4">
                    <Ring value={summary.winRate} />
                    <dl className="min-w-0 flex-1 space-y-2 text-[10.5px]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[color:var(--color-muted)]">Wins / losses</dt>
                        <dd className="font-mono text-[color:var(--color-ink)]">
                          {summary.wins} / {summary.losses}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[color:var(--color-muted)]">Gross profit</dt>
                        <dd className="font-mono text-[color:var(--color-gain)]">
                          {money(summary.grossProfit, 'USD')}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[color:var(--color-muted)]">Gross loss</dt>
                        <dd className="font-mono text-[color:var(--color-loss)]">{money(-summary.grossLoss, 'USD')}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[color:var(--color-muted)]">Sample</dt>
                        <dd className="font-mono text-[color:var(--color-ink)]">{summary.count} trades</dd>
                      </div>
                    </dl>
                  </div>
                  <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                      By strategy
                    </p>
                    <div className="mt-2 space-y-2">
                      {strategyRows.map((row) => (
                        <div key={row.label}>
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="truncate text-[color:var(--color-muted)]">{row.label}</span>
                            <span className={cn('shrink-0 font-mono', pnlClass(row.net))}>
                              {money(row.net, 'USD', true)}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-line-soft)]">
                            <div
                              className={row.net >= 0 ? 'h-full bg-[color:var(--color-gain)]' : 'h-full bg-[color:var(--color-loss)]'}
                              style={{ width: `${Math.max(4, (Math.abs(row.net) / maxStrategy) * 100)}%` }}
                            />
                          </div>
                          <p className="mt-0.5 text-[8.5px] text-[color:var(--color-muted-dim)]">{row.count} trades</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="surface rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-3.5">
                  <div className="flex items-center justify-between border-b border-[color:var(--color-line-soft)] pb-2">
                    <div>
                      <h3 className="text-[12px] font-semibold text-[color:var(--color-ink)]">{shortDate(selectedDay)}</h3>
                      <p className="mt-0.5 text-[9.5px] text-[color:var(--color-muted)]">
                        {dayTrades.length === 0 ? 'No synthetic trades' : `${dayTrades.length} synthetic trades`}
                      </p>
                    </div>
                    <span className={cn('font-mono text-[12px]', pnlClass(dayTrades.reduce((sum, trade) => sum + trade.net, 0)))}>
                      {money(dayTrades.reduce((sum, trade) => sum + trade.net, 0), 'USD', true)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {dayTrades.length === 0 ? (
                      <p className="py-3 text-[10px] leading-relaxed text-[color:var(--color-muted-dim)]">
                        Select this day in the calendar to see the empty state. Nothing is fabricated to fill it.
                      </p>
                    ) : (
                      dayTrades.map((trade) => (
                        <button
                          key={trade.id}
                          type="button"
                          onClick={() => setSelectedTradeId(trade.id)}
                          aria-pressed={selectedTrade?.id === trade.id}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left',
                            selectedTrade?.id === trade.id
                              ? 'border-[color:var(--color-blue-500)]/45 bg-[color:var(--color-accent-soft)]/30'
                              : 'border-transparent hover:border-[color:var(--color-line)] hover:bg-[color:var(--color-panel-hover)]'
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="font-mono text-[10px] text-[color:var(--color-ink)]">{trade.symbol}</span>
                            <span className="text-[9px] text-[color:var(--color-muted-dim)]">{trade.side}</span>
                          </span>
                          <span className={cn('font-mono text-[10.5px]', pnlClass(trade.net))}>
                            {money(trade.net, 'USD', true)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </section>

                <section className="surface rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-3.5">
                  <h3 className="text-[12px] font-semibold text-[color:var(--color-ink)]">Selected trade</h3>
                  {selectedTrade ? (
                    <div className="mt-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[13px] text-[color:var(--color-ink)]">
                            {selectedTrade.symbol} <span className="text-[10px] text-[color:var(--color-muted)]">{selectedTrade.side}</span>
                          </p>
                          <p className="mt-0.5 text-[9.5px] text-[color:var(--color-muted-dim)]">
                            {selectedTrade.date} · {selectedTrade.time} · {selectedTrade.duration}
                          </p>
                        </div>
                        <span className={cn('font-mono text-[13px]', pnlClass(selectedTrade.net))}>
                          {money(selectedTrade.net, 'USD', true)}
                        </span>
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[color:var(--color-line-soft)] pt-2 text-[10px]">
                        {[
                          ['Entry', selectedTrade.entry.toString()],
                          ['Exit', selectedTrade.exit.toString()],
                          ['Quantity', String(selectedTrade.quantity)],
                          ['R multiple', selectedTrade.r == null ? '—' : `${selectedTrade.r}R`],
                          ['Strategy', selectedTrade.strategy],
                          ['Grade', selectedTrade.grade],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-[color:var(--color-muted-dim)]">{label}</dt>
                            <dd className="mt-0.5 truncate font-mono text-[color:var(--color-ink)]">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-2 border-t border-[color:var(--color-line-soft)] pt-2 text-[10px] leading-relaxed text-[color:var(--color-muted)]">
                        {selectedTrade.note}
                      </p>
                      <p className="mt-2 flex items-center gap-1 text-[9px] text-[color:var(--color-muted-dim)]">
                        <Camera size={10} /> {selectedTrade.screenshots} synthetic screenshot
                        {selectedTrade.screenshots === 1 ? '' : 's'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-[10px] text-[color:var(--color-muted-dim)]">No trade selected.</p>
                  )}
                </section>
              </div>
            </div>

            <section id="demo-ledger" className="surface mt-3 scroll-mt-4 rounded border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] px-3.5 py-2.5">
                <div>
                  <h3 className="text-[12.5px] font-semibold text-[color:var(--color-ink)]">Recent trades</h3>
                  <p className="mt-0.5 text-[10px] text-[color:var(--color-muted)]">
                    {filtered.length} synthetic trades in the selected account and range
                  </p>
                </div>
                <span className="rounded border border-[color:var(--color-line)] px-2 py-1 text-[9px] text-[color:var(--color-muted-dim)]">
                  Read-only ledger
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-[11px]">
                  <thead className="border-b border-[color:var(--color-line)] text-[9px] uppercase tracking-[0.08em] text-[color:var(--color-muted-dim)]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Instrument</th>
                      <th className="px-3 py-2 font-medium">Side</th>
                      <th className="px-3 py-2 text-right font-medium">Qty</th>
                      <th className="px-3 py-2 text-right font-medium">Entry</th>
                      <th className="px-3 py-2 text-right font-medium">Exit</th>
                      <th className="px-3 py-2 text-right font-medium">R</th>
                      <th className="px-3 py-2 font-medium">Strategy</th>
                      <th className="px-3 py-2 text-right font-medium">Net</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((trade) => (
                      <tr
                        key={trade.id}
                        className={cn(
                          'border-b border-[color:var(--color-line-soft)] last:border-0',
                          selectedTrade?.id === trade.id && 'bg-[color:var(--color-accent-soft)]/20'
                        )}
                      >
                        <td className="px-3 py-2 text-[color:var(--color-muted)]">
                          {shortDate(trade.date)} <span className="text-[9px] text-[color:var(--color-muted-dim)]">{trade.time}</span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[color:var(--color-ink)]">{trade.symbol}</td>
                        <td className={trade.side === 'Long' ? 'px-3 py-2 text-[color:var(--color-gain)]' : 'px-3 py-2 text-[color:var(--color-loss)]'}>
                          {trade.side}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-[color:var(--color-muted)]">{trade.quantity}</td>
                        <td className="px-3 py-2 text-right font-mono text-[color:var(--color-muted)]">{trade.entry}</td>
                        <td className="px-3 py-2 text-right font-mono text-[color:var(--color-muted)]">{trade.exit}</td>
                        <td className="px-3 py-2 text-right font-mono text-[color:var(--color-muted)]">{trade.r == null ? '—' : `${trade.r}R`}</td>
                        <td className="px-3 py-2 text-[color:var(--color-muted)]">{trade.strategy}</td>
                        <td className={cn('px-3 py-2 text-right font-mono', pnlClass(trade.net))}>{money(trade.net, 'USD', true)}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTradeId(trade.id);
                              setSelectedDay(trade.date);
                            }}
                            className="rounded border border-[color:var(--color-line)] px-2 py-1 text-[9px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
                            aria-label={`Select ${trade.symbol} trade from ${trade.date}`}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-[11px] text-[color:var(--color-muted-dim)]">
                  No synthetic trades match this account and range.
                </p>
              ) : null}
            </section>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[color:var(--color-line-soft)] bg-[color:var(--color-rail)] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[10px] text-[color:var(--color-muted-dim)]">
                <Lock size={11} /> Isolated demo: static fixtures only, no account session, no API writes, no customer
                data.
              </p>
              <Link href="/pricing" className="text-[10.5px] font-medium text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                See what a real account includes →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
