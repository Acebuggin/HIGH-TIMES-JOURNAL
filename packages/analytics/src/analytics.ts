import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { addDays, startOfMonth, startOfYear, subDays } from 'date-fns';
import type {
  BreakdownRow,
  CalendarDay,
  DailyReview,
  DateRange,
  EquityPoint,
  Filters,
  RangePreset,
  Summary,
  Trade,
} from '@htt/engine';
import { durationMs, effectivePnl } from '@htt/engine';
import { round, roundMoney } from '@htt/engine';

export function dateInTz(iso: string, timezone: string): string {
  try {
    return formatInTimeZone(new Date(iso), timezone, 'yyyy-MM-dd');
  } catch {
    return iso.slice(0, 10);
  }
}

export function timeInTz(iso: string, timezone: string, pattern = 'HH:mm'): string {
  try {
    return formatInTimeZone(new Date(iso), timezone, pattern);
  } catch {
    return '';
  }
}

function nextDateKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * The trading day a timestamp belongs to. A trade closed at or after the
 * configured session end belongs to the next calendar day, so an 18:30 exit
 * on Sunday groups with Monday's futures session. Use 00:00 for calendar days.
 */
export function tradingDayInTz(iso: string, timezone: string, sessionEnd = '00:00'): string {
  const day = dateInTz(iso, timezone);
  const end = /^\d{2}:\d{2}$/.test(sessionEnd) ? sessionEnd : '00:00';
  if (end === '00:00') return day;
  const localTime = timeInTz(iso, timezone, 'HH:mm');
  if (!localTime || localTime < end) return day;
  return nextDateKey(day);
}

export function todayInTz(timezone: string, sessionEnd = '00:00'): string {
  return tradingDayInTz(new Date().toISOString(), timezone, sessionEnd);
}

export function resolveRange(
  preset: RangePreset,
  timezone: string,
  from: string | null,
  to: string | null,
  sessionEnd = '00:00'
): { from: string | null; to: string | null } {
  if (preset === 'custom') return { from, to };
  if (preset === 'all') return { from: null, to: null };
  const now = new Date();
  const today = todayInTz(timezone, sessionEnd);
  const tzDate = fromZonedTime(`${today}T12:00:00`, timezone);
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case '7d':
      return { from: formatInTimeZone(subDays(tzDate, 6), timezone, 'yyyy-MM-dd'), to: today };
    case '30d':
      return { from: formatInTimeZone(subDays(tzDate, 29), timezone, 'yyyy-MM-dd'), to: today };
    case '90d':
      return { from: formatInTimeZone(subDays(tzDate, 89), timezone, 'yyyy-MM-dd'), to: today };
    case 'mtd':
      return { from: formatInTimeZone(startOfMonth(tzDate), timezone, 'yyyy-MM-dd'), to: today };
    case 'ytd':
      return { from: formatInTimeZone(startOfYear(tzDate), timezone, 'yyyy-MM-dd'), to: today };
    default:
      return { from: null, to: null };
  }
}

export function applyFilters(
  trades: Trade[],
  filters: Filters,
  timezone: string,
  sessionEnd = '00:00'
): Trade[] {
  const { from, to } = resolveRange(
    filters.range.preset,
    timezone,
    filters.range.from,
    filters.range.to,
    sessionEnd
  );
  return trades.filter((trade) => {
    if (filters.accountId !== 'all' && trade.accountId !== filters.accountId) return false;
    if (filters.instrument !== 'all' && trade.symbol !== filters.instrument) return false;
    if (filters.strategyId !== 'all' && trade.strategyId !== filters.strategyId) return false;
    const day = tradingDayInTz(trade.exitTime, timezone, sessionEnd);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
}

function sortedByExit(trades: Trade[]): Trade[] {
  return [...trades].sort(
    (a, b) => new Date(a.exitTime).getTime() - new Date(b.exitTime).getTime()
  );
}

export function equityCurve(trades: Trade[]): EquityPoint[] {
  let equity = 0;
  return sortedByExit(trades).map((trade) => {
    const pnl = effectivePnl(trade);
    equity = roundMoney(equity + pnl);
    return { t: trade.exitTime, equity, pnl, tradeId: trade.id };
  });
}

export function maxDrawdown(equity: EquityPoint[]): number {
  let peak = 0;
  let maxDd = 0;
  for (const point of equity) {
    peak = Math.max(peak, point.equity);
    maxDd = Math.max(maxDd, peak - point.equity);
  }
  return roundMoney(maxDd);
}

export function dayBuckets(
  trades: Trade[],
  timezone: string,
  sessionEnd = '00:00'
): Map<string, { pnl: number; gross: number; fees: number; trades: Trade[] }> {
  const map = new Map<string, { pnl: number; gross: number; fees: number; trades: Trade[] }>();
  for (const trade of trades) {
    const day = tradingDayInTz(trade.exitTime, timezone, sessionEnd);
    const bucket = map.get(day) ?? { pnl: 0, gross: 0, fees: 0, trades: [] };
    bucket.pnl = roundMoney(bucket.pnl + effectivePnl(trade));
    bucket.gross = roundMoney(bucket.gross + trade.grossPnl);
    bucket.fees = roundMoney(bucket.fees + trade.fees);
    bucket.trades.push(trade);
    map.set(day, bucket);
  }
  return map;
}

export function summarize(
  trades: Trade[],
  timezone: string,
  startingBalance = 0,
  sessionEnd = '00:00'
): Summary {
  const curve = equityCurve(trades);
  const days = dayBuckets(trades, timezone, sessionEnd);
  const pnls = trades.map(effectivePnl);
  const wins = pnls.filter((p) => p > 0.004);
  const losses = pnls.filter((p) => p < -0.004);
  const breakeven = pnls.length - wins.length - losses.length;
  const netPnl = roundMoney(pnls.reduce((sum, p) => sum + p, 0));
  const grossPnl = roundMoney(trades.reduce((sum, t) => sum + t.grossPnl, 0));
  const fees = roundMoney(trades.reduce((sum, t) => sum + t.fees, 0));
  const grossProfit = roundMoney(wins.reduce((sum, p) => sum + p, 0));
  const grossLoss = roundMoney(Math.abs(losses.reduce((sum, p) => sum + p, 0)));
  const profitFactor = grossLoss > 0 ? round(grossProfit / grossLoss, 2) : null;

  let streakType: 'win' | 'loss' | 'none' = 'none';
  let streakCount = 0;
  for (const pnl of pnls) {
    if (pnl > 0.004) {
      if (streakType === 'win') streakCount++;
      else {
        streakType = 'win';
        streakCount = 1;
      }
    } else if (pnl < -0.004) {
      if (streakType === 'loss') streakCount++;
      else {
        streakType = 'loss';
        streakCount = 1;
      }
    }
  }

  let bestDay: { date: string; pnl: number } | null = null;
  let worstDay: { date: string; pnl: number } | null = null;
  for (const [date, bucket] of days) {
    if (!bestDay || bucket.pnl > bestDay.pnl) bestDay = { date, pnl: bucket.pnl };
    if (!worstDay || bucket.pnl < worstDay.pnl) worstDay = { date, pnl: bucket.pnl };
  }

  const rTrades = trades.filter((t) => t.rMultiple != null);
  const avgR =
    rTrades.length > 0
      ? round(rTrades.reduce((sum, t) => sum + (t.rMultiple ?? 0), 0) / rTrades.length, 2)
      : null;

  const holdTrades = trades.filter((t) => durationMs(t) > 0);
  const avgHoldMs =
    holdTrades.length > 0
      ? holdTrades.reduce((sum, t) => sum + durationMs(t), 0) / holdTrades.length
      : null;

  const dd = maxDrawdown(curve);
  const peakEquity = curve.reduce((max, p) => Math.max(max, p.equity), 0);
  const ddPct =
    startingBalance > 0 && peakEquity + startingBalance > 0
      ? round(dd / (startingBalance + peakEquity), 4)
      : null;

  return {
    count: trades.length,
    wins: wins.length,
    losses: losses.length,
    breakeven,
    winRate: trades.length ? round(wins.length / trades.length, 4) : null,
    netPnl,
    grossPnl,
    fees,
    grossProfit,
    grossLoss,
    profitFactor,
    avgWin: wins.length ? roundMoney(grossProfit / wins.length) : null,
    avgLoss: losses.length ? roundMoney(grossLoss / losses.length) : null,
    expectancy: trades.length ? roundMoney(netPnl / trades.length) : 0,
    maxDrawdown: dd,
    bestTrade: pnls.length ? roundMoney(Math.max(...pnls)) : 0,
    worstTrade: pnls.length ? roundMoney(Math.min(...pnls)) : 0,
    avgHoldMs,
    totalVolume: trades.reduce((sum, t) => sum + t.quantity, 0),
    avgR,
    rSample: rTrades.length,
    streak: { type: streakType, count: streakCount },
    bestDay,
    worstDay,
    tradingDays: days.size,
    avgDaily: days.size ? roundMoney(netPnl / days.size) : 0,
    maxDrawdownPct: ddPct,
  };
}

export function dailySeries(
  trades: Trade[],
  timezone: string,
  sessionEnd = '00:00'
): { date: string; pnl: number; trades: number; wins: number }[] {
  const buckets = dayBuckets(trades, timezone, sessionEnd);
  return [...buckets.entries()]
    .map(([date, b]) => ({
      date,
      pnl: b.pnl,
      trades: b.trades.length,
      wins: b.trades.filter((t) => effectivePnl(t) > 0.004).length,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function monthlySeries(
  trades: Trade[],
  timezone: string,
  sessionEnd = '00:00'
): { month: string; pnl: number; trades: number; wins: number }[] {
  const map = new Map<string, { pnl: number; trades: number; wins: number }>();
  for (const trade of trades) {
    const month = tradingDayInTz(trade.exitTime, timezone, sessionEnd).slice(0, 7);
    const bucket = map.get(month) ?? { pnl: 0, trades: 0, wins: 0 };
    const pnl = effectivePnl(trade);
    bucket.pnl = roundMoney(bucket.pnl + pnl);
    bucket.trades += 1;
    if (pnl > 0.004) bucket.wins += 1;
    map.set(month, bucket);
  }
  return [...map.entries()]
    .map(([month, b]) => ({ month, ...b }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function calendarMonth(
  trades: Trade[],
  year: number,
  monthIndex: number,
  timezone: string,
  reviews: DailyReview[],
  sessionEnd = '00:00'
): CalendarDay[] {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const buckets = dayBuckets(
    trades.filter((t) => tradingDayInTz(t.exitTime, timezone, sessionEnd).startsWith(prefix)),
    timezone,
    sessionEnd
  );
  const reviewDates = new Set(
    reviews.filter((r) => r.scope === 'daily' && r.date.startsWith(prefix)).map((r) => r.date)
  );
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const result: CalendarDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${prefix}-${String(d).padStart(2, '0')}`;
    const bucket = buckets.get(date);
    if (!bucket) {
      result.push({
        date,
        netPnl: 0,
        grossPnl: 0,
        fees: 0,
        trades: 0,
        wins: 0,
        losses: 0,
        winRate: null,
        skipped: false,
        screenshots: 0,
        hasReview: reviewDates.has(date),
      });
      continue;
    }
    const wins = bucket.trades.filter((t) => effectivePnl(t) > 0.004).length;
    const losses = bucket.trades.filter((t) => effectivePnl(t) < -0.004).length;
    result.push({
      date,
      netPnl: bucket.pnl,
      grossPnl: bucket.gross,
      fees: bucket.fees,
      trades: bucket.trades.length,
      wins,
      losses,
      winRate: bucket.trades.length ? round(wins / bucket.trades.length, 4) : null,
      skipped: false,
      screenshots: bucket.trades.reduce((sum, t) => sum + (t.imageCount ?? 0), 0),
      hasReview: reviewDates.has(date),
    });
  }
  return result;
}

export function streaks(
  trades: Trade[]
): { current: { type: 'win' | 'loss' | 'none'; count: number }; bestWin: number; worstLoss: number } {
  const ordered = sortedByExit(trades);
  let currentType: 'win' | 'loss' | 'none' = 'none';
  let currentCount = 0;
  let bestWin = 0;
  let worstLoss = 0;
  let runType: 'win' | 'loss' | 'none' = 'none';
  let run = 0;
  for (const trade of ordered) {
    const pnl = effectivePnl(trade);
    const type = pnl > 0.004 ? 'win' : pnl < -0.004 ? 'loss' : 'none';
    if (type !== 'none' && type === runType) run++;
    else if (type !== 'none') {
      runType = type;
      run = 1;
    }
    if (runType === 'win') bestWin = Math.max(bestWin, run);
    if (runType === 'loss') worstLoss = Math.max(worstLoss, run);
    currentType = type === 'none' ? currentType : type;
    currentCount = type === 'none' ? currentCount : run;
    if (type === 'none') {
      runType = 'none';
      run = 0;
    }
  }
  return { current: { type: currentType, count: currentCount }, bestWin, worstLoss };
}

export type Dimension =
  | 'symbol'
  | 'assetClass'
  | 'strategy'
  | 'direction'
  | 'session'
  | 'grade'
  | 'emotion'
  | 'setupQuality'
  | 'duration'
  | 'account'
  | 'weekday'
  | 'hour'
  | 'size'
  | 'rMultiple';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const ASSET_CLASS_LABELS: Record<string, string> = {
  future: 'Futures',
  forex: 'Forex',
  cfd: 'CFDs',
  equity: 'Equities',
  option: 'Options',
  crypto: 'Crypto',
  'crypto-spot': 'Crypto Spot',
  'crypto-perp': 'Crypto Derivatives',
  custom: 'Custom',
};

function assetClassLabel(value: string): string {
  return ASSET_CLASS_LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
}

export function breakdown(
  trades: Trade[],
  dimension: Dimension,
  timezone: string,
  lookups: { strategies?: Map<string, string>; accounts?: Map<string, string> } = {},
  sessionEnd = '00:00'
): BreakdownRow[] {
  const groups = new Map<string, Trade[]>();
  const labels = new Map<string, string>();

  for (const trade of trades) {
    let key: string;
    switch (dimension) {
      case 'symbol':
        key = trade.symbol;
        break;
      case 'assetClass':
        key = trade.assetClass || 'unknown';
        labels.set(key, assetClassLabel(key));
        break;
      case 'strategy':
        key = trade.strategyId ?? 'none';
        labels.set(key, trade.strategyId ? lookups.strategies?.get(trade.strategyId) ?? 'Unassigned' : 'Unassigned');
        break;
      case 'direction':
        key = trade.direction;
        labels.set(key, trade.direction === 'long' ? 'Long' : 'Short');
        break;
      case 'session':
        key = trade.session || 'Unassigned';
        break;
      case 'grade':
        key = trade.grade || 'Ungraded';
        break;
      case 'emotion':
        key = trade.emotion || 'Unrecorded';
        break;
      case 'setupQuality':
        key = trade.setupQuality ? `${trade.setupQuality}/5` : 'Unrated';
        break;
      case 'account':
        key = trade.accountId;
        labels.set(key, lookups.accounts?.get(trade.accountId) ?? 'Unknown');
        break;
      case 'weekday': {
        const idx = new Date(`${tradingDayInTz(trade.exitTime, timezone, sessionEnd)}T12:00:00Z`).getUTCDay();
        key = WEEKDAYS[idx];
        break;
      }
      case 'hour':
        key = timeInTz(trade.entryTime, timezone, 'HH');
        labels.set(key, `${key}:00`);
        break;
      case 'size': {
        const q = trade.quantity;
        key = q <= 1 ? '1 contract' : q <= 3 ? '2–3 contracts' : q <= 5 ? '4–5 contracts' : q <= 10 ? '6–10 contracts' : '10+ contracts';
        break;
      }
      case 'duration': {
        const mins = durationMs(trade) / 60000;
        key = mins < 5 ? '< 5 min' : mins < 15 ? '5–15 min' : mins < 60 ? '15–60 min' : mins < 240 ? '1–4 hours' : '4+ hours';
        break;
      }
      case 'rMultiple': {
        const r = trade.rMultiple;
        key = r == null ? 'No stop' : r < -1 ? '< -1R' : r < 0 ? '-1R to 0' : r < 1 ? '0 to 1R' : r < 2 ? '1R to 2R' : '2R+';
        break;
      }
      default:
        key = 'Unknown';
    }
    if (!labels.has(key)) labels.set(key, key);
    const list = groups.get(key) ?? [];
    list.push(trade);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .map(([key, list]) => {
      const pnls = list.map(effectivePnl);
      const wins = pnls.filter((p) => p > 0.004).length;
      const losses = pnls.filter((p) => p < -0.004).length;
      const gain = pnls.filter((p) => p > 0).reduce((s, p) => s + p, 0);
      const loss = Math.abs(pnls.filter((p) => p < 0).reduce((s, p) => s + p, 0));
      const net = roundMoney(pnls.reduce((s, p) => s + p, 0));
      const rList = list.filter((t) => t.rMultiple != null);
      return {
        key,
        label: labels.get(key) ?? key,
        count: list.length,
        wins,
        losses,
        winRate: list.length ? round(wins / list.length, 4) : null,
        netPnl: net,
        avgPnl: list.length ? roundMoney(net / list.length) : 0,
        profitFactor: loss > 0 ? round(gain / loss, 2) : null,
        volume: list.reduce((s, t) => s + t.quantity, 0),
        rSample: rList.length,
        avgR: rList.length
          ? round(rList.reduce((s, t) => s + (t.rMultiple ?? 0), 0) / rList.length, 2)
          : null,
      };
    })
    .sort((a, b) => b.netPnl - a.netPnl);
}

export function weekdayHourMatrix(
  trades: Trade[],
  timezone: string,
  sessionEnd = '00:00'
): { weekday: string; hour: number; pnl: number; trades: number }[] {
  const map = new Map<string, { weekday: string; hour: number; pnl: number; trades: number }>();
  for (const trade of trades) {
    const day = tradingDayInTz(trade.exitTime, timezone, sessionEnd);
    const weekday = WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
    const hour = Number(timeInTz(trade.entryTime, timezone, 'HH')) || 0;
    const key = `${weekday}-${hour}`;
    const cell = map.get(key) ?? { weekday, hour, pnl: 0, trades: 0 };
    cell.pnl = roundMoney(cell.pnl + effectivePnl(trade));
    cell.trades += 1;
    map.set(key, cell);
  }
  return [...map.values()];
}

export function drawdownSeries(trades: Trade[]): { t: string; drawdown: number; equity: number }[] {
  const curve = equityCurve(trades);
  let peak = 0;
  return curve.map((p) => {
    peak = Math.max(peak, p.equity);
    return { t: p.t, equity: p.equity, drawdown: roundMoney(p.equity - peak) };
  });
}

export function monthKeyRange(year: number, monthIndex: number): { start: string; end: string } {
  const start = new Date(year, monthIndex, 1);
  const end = addDays(new Date(year, monthIndex + 1, 0), 1);
  return {
    start: formatInTimeZone(start, 'UTC', 'yyyy-MM-dd'),
    end: formatInTimeZone(end, 'UTC', 'yyyy-MM-dd'),
  };
}
