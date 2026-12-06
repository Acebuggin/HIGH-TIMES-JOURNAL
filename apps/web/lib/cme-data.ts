import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';

export type CmeSymbol = 'NQ' | 'MNQ' | 'ES' | 'MES' | 'GC';
export type BacktestTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export interface OhlcvBar {
  time: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CmeSymbolInfo {
  symbol: CmeSymbol;
  label: string;
  pointValue: number;
  tickSize: number;
  months: string[];
}

export const CME_SPECS: Record<CmeSymbol, { label: string; pointValue: number; tickSize: number; basePrice: number }> = {
  NQ: { label: 'NQ — E-mini Nasdaq-100 ($20/pt)', pointValue: 20, tickSize: 0.25, basePrice: 25400 },
  MNQ: { label: 'MNQ — Micro E-mini Nasdaq ($2/pt)', pointValue: 2, tickSize: 0.25, basePrice: 25400 },
  ES: { label: 'ES — E-mini S&P 500 ($50/pt)', pointValue: 50, tickSize: 0.25, basePrice: 6150 },
  MES: { label: 'MES — Micro E-mini S&P 500 ($5/pt)', pointValue: 5, tickSize: 0.25, basePrice: 6150 },
  GC: { label: 'GC — Gold Futures ($100/pt)', pointValue: 100, tickSize: 0.1, basePrice: 2740 },
};

const TF_SECONDS: Record<BacktestTimeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '4h': 14400,
  '1d': 86400,
};

export function resolveCmeDataDir(): string | null {
  const candidates = [
    process.env.CME_DATA_DIR,
    'C:\\Users\\Alexd\\OneDrive\\Desktop\\cme-newdata\\data',
    path.join(process.cwd(), 'cme-newdata', 'data'),
    path.join(process.cwd(), '..', '..', 'cme-newdata', 'data'),
    path.join(process.cwd(), '..', '..', '..', 'cme-newdata', 'data'),
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  return null;
}

export function listAvailableCmeCatalog(): {
  available: boolean;
  symbols: CmeSymbolInfo[];
} {
  const root = resolveCmeDataDir();
  const order: CmeSymbol[] = ['NQ', 'MNQ', 'ES', 'MES', 'GC'];

  if (!root) {
    return {
      available: false,
      symbols: order.map((symbol) => ({
        symbol,
        label: CME_SPECS[symbol].label,
        pointValue: CME_SPECS[symbol].pointValue,
        tickSize: CME_SPECS[symbol].tickSize,
        months: ['2026-08'],
      })),
    };
  }

  const symbols: CmeSymbolInfo[] = [];
  for (const symbol of order) {
    const dir = path.join(root, symbol, '1m');
    let months: string[] = [];
    if (existsSync(dir)) {
      months = readdirSync(dir)
        .filter((f) => /^\d{4}-\d{2}\.parquet$/.test(f))
        .map((f) => f.replace(/\.parquet$/, ''))
        .sort()
        .reverse();
    }
    if (months.length === 0) months = ['2026-08'];
    symbols.push({
      symbol,
      label: CME_SPECS[symbol].label,
      pointValue: CME_SPECS[symbol].pointValue,
      tickSize: CME_SPECS[symbol].tickSize,
      months,
    });
  }

  return { available: true, symbols };
}

function aggregateBars(bars1m: OhlcvBar[], tf: BacktestTimeframe): OhlcvBar[] {
  if (tf === '1m') return bars1m;
  const bucketSec = TF_SECONDS[tf];
  const out: OhlcvBar[] = [];
  let current: OhlcvBar | null = null;
  let currentBucket = -1;

  for (const b of bars1m) {
    const bucket = Math.floor(b.time / bucketSec) * bucketSec;
    if (!current || bucket !== currentBucket) {
      if (current) out.push(current);
      currentBucket = bucket;
      current = {
        time: bucket,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume,
      };
    } else {
      if (b.high > current.high) current.high = b.high;
      if (b.low < current.low) current.low = b.low;
      current.close = b.close;
      current.volume += b.volume;
    }
  }
  if (current) out.push(current);
  return out;
}

function generateSampleBars(symbol: CmeSymbol, tf: BacktestTimeframe): OhlcvBar[] {
  const spec = CME_SPECS[symbol];
  const step = TF_SECONDS[tf];
  const start = Math.floor(Date.UTC(2026, 7, 10, 13, 30) / 1000);
  const bars: OhlcvBar[] = [];
  let price = spec.basePrice;
  let seed = symbol.charCodeAt(0) * 997 + step;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 400; i++) {
    const delta = (rand() - 0.49) * (spec.basePrice * 0.0014);
    const open = Number(price.toFixed(2));
    const close = Number((price + delta).toFixed(2));
    const high = Number((Math.max(open, close) + rand() * (spec.basePrice * 0.0007)).toFixed(2));
    const low = Number((Math.min(open, close) - rand() * (spec.basePrice * 0.0007)).toFixed(2));
    bars.push({
      time: start + i * step,
      open,
      high,
      low,
      close,
      volume: Math.floor(200 + rand() * 1800),
    });
    price = close;
  }
  return bars;
}

const parquet1mCache = new Map<string, { source: 'cme-newdata' | 'sample'; bars1m: OhlcvBar[] }>();

export async function loadCmeCandles({
  symbol,
  month,
  tf,
  limit = 2000,
}: {
  symbol: CmeSymbol;
  month: string;
  tf: BacktestTimeframe;
  limit?: number;
}): Promise<{ source: 'cme-newdata' | 'sample'; bars: OhlcvBar[] }> {
  const root = resolveCmeDataDir();
  if (!root) {
    return { source: 'sample', bars: generateSampleBars(symbol, tf) };
  }

  const cacheKey = `${symbol}:${month}`;
  let cached = parquet1mCache.get(cacheKey);

  if (!cached) {
    const filePath = path.join(root, symbol, '1m', `${month}.parquet`);
    if (!existsSync(filePath)) {
      return { source: 'sample', bars: generateSampleBars(symbol, tf) };
    }

    const buf = readFileSync(filePath);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const rows = (await parquetReadObjects({ file: ab, compressors })) as Record<string, unknown>[];

    const bars1m: OhlcvBar[] = [];
    let prevTime = -1;
    for (const r of rows) {
      const rawT = r.time;
      const t = typeof rawT === 'bigint' ? Number(rawT) : Number(rawT);
      const o = Number(r.open);
      const h = Number(r.high);
      const l = Number(r.low);
      const c = Number(r.close);
      const v = typeof r.volume === 'bigint' ? Number(r.volume) : Number(r.volume ?? 0);
      if (!Number.isFinite(t) || !Number.isFinite(o) || !Number.isFinite(c)) continue;
      if (t <= prevTime) continue;
      prevTime = t;
      bars1m.push({ time: t, open: o, high: h, low: l, close: c, volume: Number.isFinite(v) ? v : 0 });
    }

    if (parquet1mCache.size >= 12) {
      const oldest = parquet1mCache.keys().next().value;
      if (oldest) parquet1mCache.delete(oldest);
    }
    cached = { source: 'cme-newdata', bars1m };
    parquet1mCache.set(cacheKey, cached);
  }

  const aggregated = aggregateBars(cached.bars1m, tf);
  const sliced = aggregated.length > limit ? aggregated.slice(-limit) : aggregated;
  return { source: cached.source, bars: sliced };
}
