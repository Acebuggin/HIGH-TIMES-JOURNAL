import type { OhlcvBar } from './cme-data';

export interface PinePlotOutput {
  title: string;
  color: string;
  lineWidth: number;
  values: { time: number; value: number }[];
}

export interface PineIndicatorDef {
  id: string;
  name: string;
  code: string;
  enabled: boolean;
}

export const PINE_PRESETS: { name: string; code: string }[] = [
  {
    name: 'EMA Ribbon (9 / 21 / 55)',
    code: `//@version=5
indicator("EMA Ribbon", overlay=true)
fast = ta.ema(close, 9)
mid = ta.ema(close, 21)
slow = ta.ema(close, 55)
plot(fast, title="EMA 9", color=#22d3ee, linewidth=1)
plot(mid, title="EMA 21", color=#f59e0b, linewidth=2)
plot(slow, title="EMA 55", color=#a855f7, linewidth=2)`,
  },
  {
    name: 'Bollinger Bands (20, 2)',
    code: `//@version=5
indicator("Bollinger Bands", overlay=true)
basis = ta.sma(close, 20)
upper = ta.bb_upper(close, 20, 2)
lower = ta.bb_lower(close, 20, 2)
plot(basis, title="BB Basis", color=#94a3b8, linewidth=1)
plot(upper, title="BB Upper", color=#10b981, linewidth=1)
plot(lower, title="BB Lower", color=#f43f5e, linewidth=1)`,
  },
  {
    name: '20-Bar High / Low Channels',
    code: `//@version=5
indicator("Donchian 20", overlay=true)
hi = ta.highest(high, 20)
lo = ta.lowest(low, 20)
plot(hi, title="20H", color=#10b981, linewidth=1)
plot(lo, title="20L", color=#f43f5e, linewidth=1)`,
  },
];

const NAMED_COLORS: Record<string, string> = {
  'color.blue': '#3b82f6',
  'color.aqua': '#06b6d4',
  'color.teal': '#14b8a6',
  'color.green': '#10b981',
  'color.lime': '#84cc16',
  'color.red': '#f43f5e',
  'color.orange': '#f97316',
  'color.yellow': '#f59e0b',
  'color.purple': '#a855f7',
  'color.fuchsia': '#d946ef',
  'color.white': '#f8fafc',
  'color.gray': '#94a3b8',
  'color.silver': '#cbd5e1',
};

function resolveSeries(srcName: string, bars: OhlcvBar[]): number[] {
  const s = srcName.trim().toLowerCase();
  if (s === 'open') return bars.map((b) => b.open);
  if (s === 'high') return bars.map((b) => b.high);
  if (s === 'low') return bars.map((b) => b.low);
  if (s === 'hl2') return bars.map((b) => (b.high + b.low) / 2);
  if (s === 'hlc3') return bars.map((b) => (b.high + b.low + b.close) / 3);
  if (s === 'ohlc4') return bars.map((b) => (b.open + b.high + b.low + b.close) / 4);
  return bars.map((b) => b.close);
}

function calcSma(vals: number[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < vals.length; i++) {
    sum += vals[i]!;
    if (i >= len) sum -= vals[i - len]!;
    out.push(i >= len - 1 ? sum / len : null);
  }
  return out;
}

function calcEma(vals: number[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  const k = 2 / (len + 1);
  let ema = vals[0] ?? 0;
  for (let i = 0; i < vals.length; i++) {
    ema = i === 0 ? vals[i]! : vals[i]! * k + ema * (1 - k);
    out.push(i >= Math.min(len - 1, 2) ? ema : null);
  }
  return out;
}

function calcHighest(vals: number[], len: number): (number | null)[] {
  return vals.map((_, i) => {
    const start = Math.max(0, i - len + 1);
    let m = -Infinity;
    for (let j = start; j <= i; j++) if (vals[j]! > m) m = vals[j]!;
    return m;
  });
}

function calcLowest(vals: number[], len: number): (number | null)[] {
  return vals.map((_, i) => {
    const start = Math.max(0, i - len + 1);
    let m = Infinity;
    for (let j = start; j <= i; j++) if (vals[j]! < m) m = vals[j]!;
    return m;
  });
}

function calcBb(vals: number[], len: number, mult: number, dir: 1 | -1): (number | null)[] {
  const sma = calcSma(vals, len);
  return vals.map((_, i) => {
    const basis = sma[i];
    if (basis == null) return null;
    let sq = 0;
    for (let j = i - len + 1; j <= i; j++) {
      const d = vals[j]! - basis;
      sq += d * d;
    }
    const std = Math.sqrt(sq / len);
    return basis + dir * mult * std;
  });
}

function parseColor(raw: string | undefined, fallbackIdx: number): string {
  const palette = ['#38bdf8', '#f59e0b', '#a855f7', '#10b981', '#f43f5e'];
  if (!raw) return palette[fallbackIdx % palette.length]!;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (NAMED_COLORS[trimmed]) return NAMED_COLORS[trimmed]!;
  return palette[fallbackIdx % palette.length]!;
}

/**
 * Lightweight TradingView Pine Script (v4/v5) evaluator for overlay plots:
 * supports `input.int/float`, `ta.ema`, `ta.sma`, `ta.highest`, `ta.lowest`,
 * `ta.bb_upper`, `ta.bb_lower`, `ta.vwap`, `plot(...)`, and `hline(...)`.
 */
export function evaluatePineScript(code: string, bars: OhlcvBar[]): PinePlotOutput[] {
  if (bars.length === 0) return [];
  const lines = code.split(/\r?\n/).map((l) => l.replace(/\/\/.*$/, '').trim()).filter(Boolean);

  const numVars = new Map<string, number>();
  const seriesVars = new Map<string, (number | null)[]>();
  const plots: PinePlotOutput[] = [];

  const resolveNum = (expr: string): number => {
    const t = expr.trim();
    if (numVars.has(t)) return numVars.get(t)!;
    const n = Number(t);
    return Number.isFinite(n) ? n : 14;
  };

  const evalSeriesExpr = (expr: string): (number | null)[] => {
    const t = expr.trim();
    if (seriesVars.has(t)) return seriesVars.get(t)!;

    // ta.ema(src, len) / ema(src, len)
    const emaM = t.match(/^(?:ta\.)?ema\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (emaM) return calcEma(resolveSeries(emaM[1]!, bars), Math.max(1, Math.round(resolveNum(emaM[2]!))));

    const smaM = t.match(/^(?:ta\.)?sma\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (smaM) return calcSma(resolveSeries(smaM[1]!, bars), Math.max(1, Math.round(resolveNum(smaM[2]!))));

    const hiM = t.match(/^(?:ta\.)?highest\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (hiM) return calcHighest(resolveSeries(hiM[1]!, bars), Math.max(1, Math.round(resolveNum(hiM[2]!))));

    const loM = t.match(/^(?:ta\.)?lowest\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (loM) return calcLowest(resolveSeries(loM[1]!, bars), Math.max(1, Math.round(resolveNum(loM[2]!))));

    const bbUpM = t.match(/^(?:ta\.)?bb_upper\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (bbUpM) return calcBb(resolveSeries(bbUpM[1]!, bars), Math.max(2, Math.round(resolveNum(bbUpM[2]!))), resolveNum(bbUpM[3]!), 1);

    const bbLoM = t.match(/^(?:ta\.)?bb_lower\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (bbLoM) return calcBb(resolveSeries(bbLoM[1]!, bars), Math.max(2, Math.round(resolveNum(bbLoM[2]!))), resolveNum(bbLoM[3]!), -1);

    if (/^(?:ta\.)?vwap/.test(t)) {
      let cumPv = 0;
      let cumV = 0;
      let curDay = '';
      return bars.map((b) => {
        const day = new Date(b.time * 1000).toISOString().slice(0, 10);
        if (day !== curDay) {
          curDay = day;
          cumPv = 0;
          cumV = 0;
        }
        const v = Math.max(1, b.volume);
        cumPv += ((b.high + b.low + b.close) / 3) * v;
        cumV += v;
        return cumPv / cumV;
      });
    }

    const numVal = Number(t);
    if (Number.isFinite(numVal)) return bars.map(() => numVal);

    return resolveSeries(t, bars);
  };

  for (const line of lines) {
    // Variable assignment: x = ...
    const assignM = line.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (assignM) {
      const varName = assignM[1]!;
      const rhs = assignM[2]!.trim();
      const inputM = rhs.match(/^input(?:\.(?:int|float))?\(\s*([0-9.]+)/);
      if (inputM) {
        numVars.set(varName, Number(inputM[1]));
        continue;
      }
      if (/^[0-9.]+$/.test(rhs)) {
        numVars.set(varName, Number(rhs));
        continue;
      }
      seriesVars.set(varName, evalSeriesExpr(rhs));
      continue;
    }

    // plot(expr, title="...", color=..., linewidth=...)
    const plotM = line.match(/^plot\((.+)\)$/);
    if (plotM) {
      const inner = plotM[1]!;
      const args = inner.split(',').map((a) => a.trim());
      const firstExpr = args[0] ?? 'close';
      const titleArg = args.find((a) => a.startsWith('title='))?.replace(/^title=["']|["']$/g, '') ?? firstExpr;
      const colorArg = args.find((a) => a.startsWith('color='))?.replace(/^color=/, '');
      const widthArg = args.find((a) => a.startsWith('linewidth='))?.replace(/^linewidth=/, '');
      const series = evalSeriesExpr(firstExpr);
      const values: { time: number; value: number }[] = [];
      for (let i = 0; i < bars.length; i++) {
        const v = series[i];
        if (v != null && Number.isFinite(v)) {
          values.push({ time: bars[i]!.time, value: Number(v.toFixed(2)) });
        }
      }
      plots.push({
        title: titleArg,
        color: parseColor(colorArg, plots.length),
        lineWidth: Math.min(4, Math.max(1, Number(widthArg) || 1)),
        values,
      });
    }
  }

  return plots;
}
