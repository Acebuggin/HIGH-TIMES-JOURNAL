import type { OhlcvBar } from './cme-data';

export interface PinePlotOutput {
  title: string;
  color: string;
  lineWidth: number;
  values: { time: number; value: number }[];
}

export interface PineHlineOutput {
  title: string;
  price: number;
  color: string;
  lineStyle: 'solid' | 'dashed' | 'dotted';
}

export interface PineEvalResult {
  plots: PinePlotOutput[];
  hlines: PineHlineOutput[];
  errors: string[];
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
mid = (hi + lo) / 2
plot(hi, title="20H", color=#10b981, linewidth=1)
plot(mid, title="20M", color=#94a3b8, linewidth=1)
plot(lo, title="20L", color=#f43f5e, linewidth=1)`,
  },
  {
    name: 'ATR Keltner Channels (20, 1.5)',
    code: `//@version=5
indicator("Keltner 20", overlay=true)
basis = ta.ema(close, 20)
atrVal = ta.atr(14)
upper = basis + atrVal * 1.5
lower = basis - atrVal * 1.5
plot(basis, title="KC Basis", color=#38bdf8, linewidth=1)
plot(upper, title="KC Upper", color=#10b981, linewidth=1)
plot(lower, title="KC Lower", color=#f43f5e, linewidth=1)`,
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

function splitArgs(inner: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]!;
    if (quote) {
      cur += ch;
      if (ch === quote && inner[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function calcSma(vals: (number | null)[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < vals.length; i++) {
    if (i < len - 1) {
      out.push(null);
      continue;
    }
    let sum = 0;
    let valid = true;
    for (let j = i - len + 1; j <= i; j++) {
      const v = vals[j];
      if (v == null) {
        valid = false;
        break;
      }
      sum += v;
    }
    out.push(valid ? sum / len : null);
  }
  return out;
}

function calcEma(vals: (number | null)[], len: number): (number | null)[] {
  const out: (number | null)[] = [];
  const k = 2 / (len + 1);
  let ema: number | null = null;
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    if (v == null) {
      out.push(null);
      continue;
    }
    ema = ema == null ? v : v * k + ema * (1 - k);
    out.push(i >= Math.min(len - 1, 2) ? ema : null);
  }
  return out;
}

function calcStdev(vals: (number | null)[], len: number): (number | null)[] {
  const sma = calcSma(vals, len);
  return vals.map((_, i) => {
    const basis = sma[i];
    if (basis == null) return null;
    let sq = 0;
    for (let j = i - len + 1; j <= i; j++) {
      const v = vals[j];
      if (v == null) return null;
      const d = v - basis;
      sq += d * d;
    }
    return Math.sqrt(sq / len);
  });
}

function calcHighest(vals: (number | null)[], len: number): (number | null)[] {
  return vals.map((_, i) => {
    const start = Math.max(0, i - len + 1);
    let m = -Infinity;
    for (let j = start; j <= i; j++) {
      const v = vals[j];
      if (v != null && v > m) m = v;
    }
    return Number.isFinite(m) ? m : null;
  });
}

function calcLowest(vals: (number | null)[], len: number): (number | null)[] {
  return vals.map((_, i) => {
    const start = Math.max(0, i - len + 1);
    let m = Infinity;
    for (let j = start; j <= i; j++) {
      const v = vals[j];
      if (v != null && v < m) m = v;
    }
    return Number.isFinite(m) ? m : null;
  });
}

function calcAtr(bars: OhlcvBar[], len: number): (number | null)[] {
  const tr: (number | null)[] = bars.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const prevC = bars[i - 1]!.close;
    return Math.max(b.high - b.low, Math.abs(b.high - prevC), Math.abs(b.low - prevC));
  });
  return calcEma(tr, len);
}

function calcRsi(vals: (number | null)[], len: number): (number | null)[] {
  const out: (number | null)[] = [null];
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < vals.length; i++) {
    const cur = vals[i];
    const prev = vals[i - 1];
    if (cur == null || prev == null) {
      out.push(null);
      continue;
    }
    const diff = cur - prev;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    if (i <= len) {
      avgGain += gain / len;
      avgLoss += loss / len;
      out.push(i === len ? (avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss)) : null);
    } else {
      avgGain = (avgGain * (len - 1) + gain) / len;
      avgLoss = (avgLoss * (len - 1) + loss) / len;
      out.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
    }
  }
  return out;
}

function calcBb(vals: (number | null)[], len: number, mult: number, dir: 1 | -1): (number | null)[] {
  const sma = calcSma(vals, len);
  const std = calcStdev(vals, len);
  return vals.map((_, i) => {
    const b = sma[i];
    const s = std[i];
    if (b == null || s == null) return null;
    return b + dir * mult * s;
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
 * Detailed Pine Script (v4/v5) evaluator for overlay plots and horizontal lines.
 * Supports `input.int/float`, `ta.ema`, `ta.sma`, `ta.atr`, `ta.rsi`, `ta.stdev`,
 * `ta.highest`, `ta.lowest`, `ta.bb_upper`, `ta.bb_lower`, `ta.vwap`, basic series
 * arithmetic (`+`, `-`, `*`, `/`), `plot(...)`, and `hline(...)`.
 */
export function evaluatePineScriptDetailed(code: string, bars: OhlcvBar[]): PineEvalResult {
  if (bars.length === 0) return { plots: [], hlines: [], errors: [] };
  const rawLines = code.split(/\r?\n/);

  const numVars = new Map<string, number>();
  const seriesVars = new Map<string, (number | null)[]>();
  const plots: PinePlotOutput[] = [];
  const hlines: PineHlineOutput[] = [];
  const errors: string[] = [];

  const builtinSeries = (name: string): (number | null)[] | null => {
    const s = name.trim().toLowerCase();
    if (s === 'open') return bars.map((b) => b.open);
    if (s === 'high') return bars.map((b) => b.high);
    if (s === 'low') return bars.map((b) => b.low);
    if (s === 'close') return bars.map((b) => b.close);
    if (s === 'volume') return bars.map((b) => b.volume);
    if (s === 'hl2') return bars.map((b) => (b.high + b.low) / 2);
    if (s === 'hlc3') return bars.map((b) => (b.high + b.low + b.close) / 3);
    if (s === 'ohlc4') return bars.map((b) => (b.open + b.high + b.low + b.close) / 4);
    return null;
  };

  const resolveNum = (expr: string, lineNo: number): number => {
    const t = expr.trim();
    if (numVars.has(t)) return numVars.get(t)!;
    const n = Number(t);
    if (Number.isFinite(n)) return n;
    errors.push(`Line ${lineNo}: expected numeric value for "${t}", using 14.`);
    return 14;
  };

  const evalSeriesExpr = (expr: string, lineNo: number): (number | null)[] => {
    let t = expr.trim();
    if (t.startsWith('(') && t.endsWith(')')) {
      let depth = 0;
      let wrapsWhole = true;
      for (let i = 0; i < t.length - 1; i++) {
        if (t[i] === '(') depth++;
        else if (t[i] === ')') depth--;
        if (depth === 0) {
          wrapsWhole = false;
          break;
        }
      }
      if (wrapsWhole) t = t.slice(1, -1).trim();
    }

    if (seriesVars.has(t)) return seriesVars.get(t)!;
    if (numVars.has(t)) {
      const v = numVars.get(t)!;
      return bars.map(() => v);
    }

    const builtin = builtinSeries(t);
    if (builtin) return builtin;

    const numVal = Number(t);
    if (Number.isFinite(numVal)) return bars.map(() => numVal);

    // Function calls (ta.*)
    const fnM = t.match(/^([a-zA-Z_][\w.]*)\((.+)\)$/);
    if (fnM) {
      const fn = fnM[1]!.toLowerCase();
      const args = splitArgs(fnM[2]!);
      if (fn === 'ta.ema' || fn === 'ema') {
        return calcEma(evalSeriesExpr(args[0] ?? 'close', lineNo), Math.max(1, Math.round(resolveNum(args[1] ?? '20', lineNo))));
      }
      if (fn === 'ta.sma' || fn === 'sma') {
        return calcSma(evalSeriesExpr(args[0] ?? 'close', lineNo), Math.max(1, Math.round(resolveNum(args[1] ?? '20', lineNo))));
      }
      if (fn === 'ta.stdev' || fn === 'stdev') {
        return calcStdev(evalSeriesExpr(args[0] ?? 'close', lineNo), Math.max(2, Math.round(resolveNum(args[1] ?? '20', lineNo))));
      }
      if (fn === 'ta.highest' || fn === 'highest') {
        return calcHighest(evalSeriesExpr(args[0] ?? 'high', lineNo), Math.max(1, Math.round(resolveNum(args[1] ?? '20', lineNo))));
      }
      if (fn === 'ta.lowest' || fn === 'lowest') {
        return calcLowest(evalSeriesExpr(args[0] ?? 'low', lineNo), Math.max(1, Math.round(resolveNum(args[1] ?? '20', lineNo))));
      }
      if (fn === 'ta.atr' || fn === 'atr') {
        return calcAtr(bars, Math.max(1, Math.round(resolveNum(args[0] ?? '14', lineNo))));
      }
      if (fn === 'ta.rsi' || fn === 'rsi') {
        return calcRsi(evalSeriesExpr(args[0] ?? 'close', lineNo), Math.max(2, Math.round(resolveNum(args[1] ?? '14', lineNo))));
      }
      if (fn === 'ta.bb_upper' || fn === 'bb_upper') {
        return calcBb(
          evalSeriesExpr(args[0] ?? 'close', lineNo),
          Math.max(2, Math.round(resolveNum(args[1] ?? '20', lineNo))),
          resolveNum(args[2] ?? '2', lineNo),
          1
        );
      }
      if (fn === 'ta.bb_lower' || fn === 'bb_lower') {
        return calcBb(
          evalSeriesExpr(args[0] ?? 'close', lineNo),
          Math.max(2, Math.round(resolveNum(args[1] ?? '20', lineNo))),
          resolveNum(args[2] ?? '2', lineNo),
          -1
        );
      }
      errors.push(`Line ${lineNo}: unsupported function "${fn}".`);
      return bars.map(() => null);
    }

    if (/^(?:ta\.)?vwap(?:\(\))?$/i.test(t)) {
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

    // Binary arithmetic (+, -, *, /) respecting parentheses
    for (const ops of [['+', '-'], ['*', '/']]) {
      let depth = 0;
      for (let i = t.length - 1; i >= 1; i--) {
        const ch = t[i]!;
        if (ch === ')') depth++;
        else if (ch === '(') depth--;
        else if (depth === 0 && ops.includes(ch)) {
          const left = evalSeriesExpr(t.slice(0, i), lineNo);
          const right = evalSeriesExpr(t.slice(i + 1), lineNo);
          return left.map((lv, idx) => {
            const rv = right[idx];
            if (lv == null || rv == null) return null;
            if (ch === '+') return lv + rv;
            if (ch === '-') return lv - rv;
            if (ch === '*') return lv * rv;
            return rv === 0 ? null : lv / rv;
          });
        }
      }
    }

    errors.push(`Line ${lineNo}: unrecognized expression "${t}".`);
    return bars.map(() => null);
  };

  for (let i = 0; i < rawLines.length; i++) {
    const lineNo = i + 1;
    const line = rawLines[i]!.replace(/\/\/.*$/, '').trim();
    if (!line || /^indicator\(/i.test(line) || /^study\(/i.test(line)) continue;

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
      if (/^-?[0-9]+(\.[0-9]+)?$/.test(rhs)) {
        numVars.set(varName, Number(rhs));
        continue;
      }
      seriesVars.set(varName, evalSeriesExpr(rhs, lineNo));
      continue;
    }

    // plot(expr, title="...", color=..., linewidth=...)
    const plotM = line.match(/^plot\((.+)\)$/);
    if (plotM) {
      const args = splitArgs(plotM[1]!);
      const firstExpr = args[0] ?? 'close';
      const titleArg = args.find((a) => a.startsWith('title='))?.replace(/^title=["']|["']$/g, '') ?? firstExpr;
      const colorArg = args.find((a) => a.startsWith('color='))?.replace(/^color=/, '');
      const widthArg = args.find((a) => a.startsWith('linewidth='))?.replace(/^linewidth=/, '');
      const series = evalSeriesExpr(firstExpr, lineNo);
      const values: { time: number; value: number }[] = [];
      for (let b = 0; b < bars.length; b++) {
        const v = series[b];
        if (v != null && Number.isFinite(v)) {
          values.push({ time: bars[b]!.time, value: Number(v.toFixed(2)) });
        }
      }
      plots.push({
        title: titleArg,
        color: parseColor(colorArg, plots.length),
        lineWidth: Math.min(4, Math.max(1, Number(widthArg) || 1)),
        values,
      });
      continue;
    }

    // hline(price, title="...", color=..., linestyle=...)
    const hlineM = line.match(/^hline\((.+)\)$/);
    if (hlineM) {
      const args = splitArgs(hlineM[1]!);
      const price = resolveNum(args[0] ?? '0', lineNo);
      const titleArg = args.find((a) => a.startsWith('title='))?.replace(/^title=["']|["']$/g, '') ?? `HLine ${price}`;
      const colorArg = args.find((a) => a.startsWith('color='))?.replace(/^color=/, '');
      const styleArg = args.find((a) => a.startsWith('linestyle='))?.toLowerCase() ?? '';
      const lineStyle: 'solid' | 'dashed' | 'dotted' = styleArg.includes('dotted')
        ? 'dotted'
        : styleArg.includes('solid')
          ? 'solid'
          : 'dashed';
      hlines.push({
        title: titleArg,
        price,
        color: parseColor(colorArg, plots.length + hlines.length),
        lineStyle,
      });
      continue;
    }

    errors.push(`Line ${lineNo}: unsupported statement "${line}".`);
  }

  return { plots, hlines, errors };
}

export function evaluatePineScript(code: string, bars: OhlcvBar[]): PinePlotOutput[] {
  return evaluatePineScriptDetailed(code, bars).plots;
}

/**
 * Converts a plain-English indicator description into ready-to-run Pine Script v5.
 */
export function generatePineFromPrompt(prompt: string): { name: string; code: string } {
  const q = prompt.toLowerCase();
  const nums = Array.from(q.matchAll(/\b(\d{1,3})\b/g)).map((m) => Number(m[1]));

  if (q.includes('bollinger') || q.includes('bb')) {
    const len = nums[0] ?? 20;
    const mult = nums[1] ?? 2;
    return {
      name: `Bollinger Bands (${len}, ${mult})`,
      code: `//@version=5\nindicator("Bollinger Bands", overlay=true)\nbasis = ta.sma(close, ${len})\nupper = ta.bb_upper(close, ${len}, ${mult})\nlower = ta.bb_lower(close, ${len}, ${mult})\nplot(basis, title="BB Basis", color=#94a3b8, linewidth=1)\nplot(upper, title="BB Upper", color=#10b981, linewidth=1)\nplot(lower, title="BB Lower", color=#f43f5e, linewidth=1)`,
    };
  }

  if (q.includes('keltner') || q.includes('atr')) {
    const len = nums[0] ?? 20;
    return {
      name: `ATR Keltner (${len}, 1.5)`,
      code: `//@version=5\nindicator("ATR Keltner", overlay=true)\nbasis = ta.ema(close, ${len})\natrVal = ta.atr(14)\nupper = basis + atrVal * 1.5\nlower = basis - atrVal * 1.5\nplot(basis, title="KC Basis", color=#38bdf8, linewidth=1)\nplot(upper, title="KC Upper", color=#10b981, linewidth=1)\nplot(lower, title="KC Lower", color=#f43f5e, linewidth=1)`,
    };
  }

  if (q.includes('high') || q.includes('low') || q.includes('donchian') || q.includes('channel') || q.includes('range')) {
    const len = nums[0] ?? 20;
    return {
      name: `Donchian ${len} High/Low`,
      code: `//@version=5\nindicator("Donchian ${len}", overlay=true)\nhi = ta.highest(high, ${len})\nlo = ta.lowest(low, ${len})\nmid = (hi + lo) / 2\nplot(hi, title="${len}H", color=#10b981, linewidth=1)\nplot(mid, title="${len}M", color=#94a3b8, linewidth=1)\nplot(lo, title="${len}L", color=#f43f5e, linewidth=1)`,
    };
  }

  if (q.includes('vwap')) {
    return {
      name: 'Session VWAP + EMA 20',
      code: `//@version=5\nindicator("VWAP + EMA 20", overlay=true)\nv = ta.vwap()\ne = ta.ema(close, 20)\nplot(v, title="VWAP", color=#a855f7, linewidth=2)\nplot(e, title="EMA 20", color=#38bdf8, linewidth=1)`,
    };
  }

  if (q.includes('sma')) {
    const len1 = nums[0] ?? 20;
    const len2 = nums[1] ?? 50;
    return {
      name: `SMA (${len1} / ${len2})`,
      code: `//@version=5\nindicator("SMA Cross", overlay=true)\nfast = ta.sma(close, ${len1})\nslow = ta.sma(close, ${len2})\nplot(fast, title="SMA ${len1}", color=#22d3ee, linewidth=2)\nplot(slow, title="SMA ${len2}", color=#f59e0b, linewidth=2)`,
    };
  }

  const len1 = nums[0] ?? 9;
  const len2 = nums[1] ?? 21;
  const len3 = nums[2] ?? 55;
  return {
    name: `EMA Ribbon (${len1}/${len2}/${len3})`,
    code: `//@version=5\nindicator("EMA Ribbon", overlay=true)\nfast = ta.ema(close, ${len1})\nmid = ta.ema(close, ${len2})\nslow = ta.ema(close, ${len3})\nplot(fast, title="EMA ${len1}", color=#22d3ee, linewidth=1)\nplot(mid, title="EMA ${len2}", color=#f59e0b, linewidth=2)\nplot(slow, title="EMA ${len3}", color=#a855f7, linewidth=2)`,
  };
}
