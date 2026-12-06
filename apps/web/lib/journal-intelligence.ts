import { hasHighImpactNews } from './economic-calendar';

export interface IntelligenceTrade {
  id: string;
  accountId?: string | null;
  symbol: string;
  direction: string;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  exitTimeIso: string;
  dateKey: string;
  netPnl: number;
  rMultiple: number | null;
  setupName: string | null;
}

export interface IntelligenceAccount {
  id: string;
  name: string;
  firm: string | null;
  type: string;
  startingBalance: number;
  profitTarget: number | null;
  maxLoss: number | null;
  dailyLossLimit: number | null;
  consistencyPct: number | null;
}

export interface SessionBucket {
  key: 'asia' | 'london' | 'ny-open' | 'ny-pm';
  label: string;
  hours: string;
  trades: number;
  wins: number;
  netPnl: number;
  winRate: number;
}

export interface TiltFlag {
  tradeId: string;
  dateKey: string;
  symbol: string;
  reason: string;
  netPnl: number;
}

export interface PlaybookStats {
  name: string;
  trades: number;
  wins: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
  avgR: number;
}

export interface PropRiskSnapshot {
  accountName: string;
  currentEquity: number;
  netPnl: number;
  todayPnl: number;
  dllLimit: number | null;
  dllUsedPct: number;
  dllRemaining: number | null;
  maxLossLimit: number | null;
  maxLossRemaining: number | null;
  profitTarget: number | null;
  targetProgressPct: number;
  consistencyLimitPct: number;
  bestDaySharePct: number;
  consistencyViolation: boolean;
  passReadinessPct: number;
}

export function computeSessionBreakdown(
  trades: IntelligenceTrade[],
  timezone: string,
): SessionBucket[] {
  const buckets: SessionBucket[] = [
    { key: 'asia', label: 'Asia', hours: '18:00–02:59', trades: 0, wins: 0, netPnl: 0, winRate: 0 },
    { key: 'london', label: 'London', hours: '03:00–08:29', trades: 0, wins: 0, netPnl: 0, winRate: 0 },
    { key: 'ny-open', label: 'NY Open', hours: '08:30–11:59', trades: 0, wins: 0, netPnl: 0, winRate: 0 },
    { key: 'ny-pm', label: 'NY Afternoon', hours: '12:00–17:59', trades: 0, wins: 0, netPnl: 0, winRate: 0 },
  ];

  for (const t of trades) {
    const dt = new Date(t.exitTimeIso);
    let hour = 9;
    let minute = 30;
    if (Number.isFinite(dt.getTime())) {
      const parts = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
        timeZone: timezone,
      }).formatToParts(dt);
      hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 9);
      minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 30);
    }
    const mins = hour * 60 + minute;
    let idx = 3; // ny-pm
    if (mins >= 18 * 60 || mins < 3 * 60) idx = 0;
    else if (mins >= 3 * 60 && mins < 8 * 60 + 30) idx = 1;
    else if (mins >= 8 * 60 + 30 && mins < 12 * 60) idx = 2;

    buckets[idx].trades += 1;
    if (t.netPnl > 0) buckets[idx].wins += 1;
    buckets[idx].netPnl += t.netPnl;
  }

  for (const b of buckets) {
    b.winRate = b.trades > 0 ? Math.round((b.wins / b.trades) * 100) : 0;
  }

  return buckets;
}

export function detectTiltTrades(trades: IntelligenceTrade[]): {
  flags: TiltFlag[];
  tiltCost: number;
} {
  const sorted = [...trades].sort((a, b) => a.exitTimeIso.localeCompare(b.exitTimeIso));
  const flags: TiltFlag[] = [];
  let consecutiveLosses = 0;

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : null;

    if (prev && prev.netPnl < 0) {
      const diffMs = Date.parse(cur.exitTimeIso) - Date.parse(prev.exitTimeIso);
      if (Number.isFinite(diffMs) && diffMs >= 0 && diffMs <= 5 * 60 * 1000) {
        flags.push({
          tradeId: cur.id,
          dateKey: cur.dateKey,
          symbol: cur.symbol,
          reason: 'Rapid re-entry (<5m after loss)',
          netPnl: cur.netPnl,
        });
      } else if (consecutiveLosses >= 2 && cur.quantity > prev.quantity * 1.25) {
        flags.push({
          tradeId: cur.id,
          dateKey: cur.dateKey,
          symbol: cur.symbol,
          reason: `Oversized (${cur.quantity} vs ${prev.quantity}) after ${consecutiveLosses} losses`,
          netPnl: cur.netPnl,
        });
      }
    }

    if (cur.netPnl < 0) consecutiveLosses += 1;
    else if (cur.netPnl > 0) consecutiveLosses = 0;
  }

  const tiltCost = flags.reduce((acc, f) => acc + f.netPnl, 0);
  return { flags, tiltCost };
}

export function computeNewsDayComparison(trades: IntelligenceTrade[]): {
  newsTrades: number;
  newsPnl: number;
  newsWinRate: number;
  normalTrades: number;
  normalPnl: number;
  normalWinRate: number;
} {
  let newsTrades = 0;
  let newsWins = 0;
  let newsPnl = 0;
  let normalTrades = 0;
  let normalWins = 0;
  let normalPnl = 0;

  for (const t of trades) {
    if (hasHighImpactNews(t.dateKey)) {
      newsTrades += 1;
      if (t.netPnl > 0) newsWins += 1;
      newsPnl += t.netPnl;
    } else {
      normalTrades += 1;
      if (t.netPnl > 0) normalWins += 1;
      normalPnl += t.netPnl;
    }
  }

  return {
    newsTrades,
    newsPnl,
    newsWinRate: newsTrades > 0 ? Math.round((newsWins / newsTrades) * 100) : 0,
    normalTrades,
    normalPnl,
    normalWinRate: normalTrades > 0 ? Math.round((normalWins / normalTrades) * 100) : 0,
  };
}

export function computePlaybookComparison(trades: IntelligenceTrade[]): PlaybookStats[] {
  const map = new Map<string, IntelligenceTrade[]>();
  for (const t of trades) {
    const key = t.setupName?.trim() || 'Discretionary';
    const arr = map.get(key) ?? [];
    arr.push(t);
    map.set(key, arr);
  }

  const out: PlaybookStats[] = [];
  for (const [name, list] of map.entries()) {
    const wins = list.filter((t) => t.netPnl > 0);
    const losses = list.filter((t) => t.netPnl < 0);
    const netPnl = list.reduce((s, t) => s + t.netPnl, 0);
    const grossWin = wins.reduce((s, t) => s + t.netPnl, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.netPnl, 0));
    const rList = list.filter((t) => t.rMultiple != null).map((t) => t.rMultiple as number);
    const avgR = rList.length > 0 ? rList.reduce((s, r) => s + r, 0) / rList.length : 0;

    out.push({
      name,
      trades: list.length,
      wins: wins.length,
      winRate: list.length > 0 ? Math.round((wins.length / list.length) * 100) : 0,
      netPnl,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0,
      avgR,
    });
  }

  return out.sort((a, b) => b.netPnl - a.netPnl);
}

export function computePropRiskSnapshot(
  account: IntelligenceAccount | null,
  trades: IntelligenceTrade[],
  todayKey: string,
): PropRiskSnapshot | null {
  if (!account) return null;

  const netPnl = trades.reduce((s, t) => s + t.netPnl, 0);
  const currentEquity = account.startingBalance + netPnl;
  const todayPnl = trades
    .filter((t) => t.dateKey === todayKey)
    .reduce((s, t) => s + t.netPnl, 0);

  const dllLimit = account.dailyLossLimit && account.dailyLossLimit > 0 ? account.dailyLossLimit : null;
  const todayLoss = todayPnl < 0 ? Math.abs(todayPnl) : 0;
  const dllUsedPct = dllLimit ? Math.min(100, Math.round((todayLoss / dllLimit) * 100)) : 0;
  const dllRemaining = dllLimit ? Math.max(0, dllLimit - todayLoss) : null;

  // Compute running peak drawdown
  const sorted = [...trades].sort((a, b) => a.exitTimeIso.localeCompare(b.exitTimeIso));
  let peak = account.startingBalance;
  let equity = account.startingBalance;
  let maxDd = 0;
  const dayTotals = new Map<string, number>();

  for (const t of sorted) {
    equity += t.netPnl;
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDd) maxDd = dd;
    dayTotals.set(t.dateKey, (dayTotals.get(t.dateKey) ?? 0) + t.netPnl);
  }

  const maxLossLimit = account.maxLoss && account.maxLoss > 0 ? account.maxLoss : null;
  const maxLossRemaining = maxLossLimit ? Math.max(0, maxLossLimit - maxDd) : null;

  const profitTarget = account.profitTarget && account.profitTarget > 0 ? account.profitTarget : null;
  const targetProgressPct = profitTarget
    ? Math.max(0, Math.min(100, Math.round((netPnl / profitTarget) * 100)))
    : 0;

  const bestDay = Math.max(0, ...Array.from(dayTotals.values()));
  const consistencyLimitPct = account.consistencyPct && account.consistencyPct > 0 ? account.consistencyPct : 30;
  const bestDaySharePct = netPnl > 0 ? Math.round((bestDay / netPnl) * 100) : 0;
  const consistencyViolation = netPnl > 0 && bestDaySharePct > consistencyLimitPct;

  const passReadinessPct = profitTarget
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(targetProgressPct * (consistencyViolation ? 0.75 : 1)),
        ),
      )
    : netPnl > 0
      ? 100
      : 0;

  return {
    accountName: account.name,
    currentEquity,
    netPnl,
    todayPnl,
    dllLimit,
    dllUsedPct,
    dllRemaining,
    maxLossLimit,
    maxLossRemaining,
    profitTarget,
    targetProgressPct,
    consistencyLimitPct,
    bestDaySharePct,
    consistencyViolation,
    passReadinessPct,
  };
}

export const POSITION_PRESETS: { id: string; label: string; dollarPerPoint: number }[] = [
  { id: 'MNQ', label: 'MNQ ($2/pt)', dollarPerPoint: 2 },
  { id: 'NQ', label: 'NQ ($20/pt)', dollarPerPoint: 20 },
  { id: 'MES', label: 'MES ($5/pt)', dollarPerPoint: 5 },
  { id: 'ES', label: 'ES ($50/pt)', dollarPerPoint: 50 },
  { id: 'GC', label: 'GC ($100/pt)', dollarPerPoint: 100 },
  { id: 'CL', label: 'CL ($1,000/pt)', dollarPerPoint: 1000 },
];
