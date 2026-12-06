'use client';

import * as React from 'react';
import {
  CandlestickSeries,
  CrosshairMode,
  TickMarkType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useTheme } from '@/components/theme-provider';
import type { BacktestTimeframe, CmeSymbol, OhlcvBar } from '@/lib/cme-data';

const MINI_SYMBOLS: CmeSymbol[] = ['NQ', 'MNQ', 'ES', 'MES', 'GC'];
const MINI_TFS: BacktestTimeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

function fmtTick(ts: number, tickType: TickMarkType, timeZone: string): string {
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

function findUpperBound(bars: OhlcvBar[], replayTime: number): number {
  let lo = 0;
  let hi = bars.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (bars[mid]!.time <= replayTime) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(1, lo);
}

export function BacktestMiniChart({
  symbol: initialSymbol,
  month,
  tf: initialTf,
  replayTime,
  height = 240,
  timezone = 'America/New_York',
  upColor = '#10b981',
  downColor = '#f43f5e',
}: {
  symbol: CmeSymbol;
  month: string;
  tf: BacktestTimeframe;
  replayTime: number | null;
  height?: number;
  timezone?: string;
  upColor?: string;
  downColor?: string;
}) {
  const { theme } = useTheme();
  const isDark = theme === 'midnight';
  const [symbol, setSymbol] = React.useState<CmeSymbol>(initialSymbol);
  const [tf, setTf] = React.useState<BacktestTimeframe>(initialTf);
  const [bars, setBars] = React.useState<OhlcvBar[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => setSymbol(initialSymbol), [initialSymbol]);
  React.useEffect(() => setTf(initialTf), [initialTf]);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const seriesRef = React.useRef<ISeriesApi<'Candlestick'> | null>(null);
  const renderedStateRef = React.useRef<{ key: string; count: number }>({ key: '', count: 0 });

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(
      `/api/backtest/candles?symbol=${encodeURIComponent(symbol)}&month=${encodeURIComponent(month)}&tf=${encodeURIComponent(tf)}`,
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { bars?: OhlcvBar[] } | null) => {
        if (data?.bars) {
          setBars(data.bars);
          renderedStateRef.current = { key: '', count: 0 };
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [symbol, month, tf]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = createChart(el, {
      width: Math.max(240, el.clientWidth),
      height,
      layout: {
        background: { color: 'transparent' },
        textColor: isDark ? '#cbd5e1' : '#334155',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 10,
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)' },
        horzLines: { color: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        autoScale: true,
        borderColor: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)',
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)',
        tickMarkFormatter: (time: Time, tickType: TickMarkType) =>
          typeof time === 'number' ? fmtTick(time, tickType, timezone) : String(time),
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor,
      downColor,
      borderUpColor: upColor,
      borderDownColor: downColor,
      wickUpColor: upColor,
      wickDownColor: downColor,
    });
    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0) chart.applyOptions({ width: el.clientWidth });
    });
    ro.observe(el);
    chartRef.current = chart;
    seriesRef.current = series;
    renderedStateRef.current = { key: '', count: 0 };
    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [isDark]);

  React.useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;
    chart.applyOptions({
      height,
      timeScale: {
        tickMarkFormatter: (time: Time, tickType: TickMarkType) =>
          typeof time === 'number' ? fmtTick(time, tickType, timezone) : String(time),
      },
    });
    series.applyOptions({
      upColor,
      downColor,
      borderUpColor: upColor,
      borderDownColor: downColor,
      wickUpColor: upColor,
      wickDownColor: downColor,
    });
  }, [height, timezone, upColor, downColor]);

  const targetCount = React.useMemo(() => {
    if (bars.length === 0) return 0;
    if (!replayTime) return Math.min(120, bars.length);
    return findUpperBound(bars, replayTime);
  }, [bars, replayTime]);

  React.useEffect(() => {
    const s = seriesRef.current;
    const chart = chartRef.current;
    if (!s || !chart || bars.length === 0 || targetCount === 0) return;

    const datasetKey = `${symbol}:${month}:${tf}:${bars[0]?.time ?? 0}:${bars.length}`;
    const prev = renderedStateRef.current;

    if (prev.key === datasetKey && targetCount === prev.count + 1) {
      const b = bars[targetCount - 1]!;
      s.update({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      });
      renderedStateRef.current = { key: datasetKey, count: targetCount };
      return;
    }

    if (prev.key === datasetKey && targetCount === prev.count) {
      return;
    }

    const slice = bars.slice(0, targetCount);
    s.setData(
      slice.map((b) => ({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );
    s.priceScale().applyOptions({ autoScale: true });
    chart.timeScale().scrollToRealTime();
    renderedStateRef.current = { key: datasetKey, count: targetCount };
  }, [bars, targetCount, symbol, month, tf]);

  const last = targetCount > 0 ? bars[targetCount - 1] : undefined;

  return (
    <div className="sl-win-secondary rounded-2xl p-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Secondary pane symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value as CmeSymbol)}
            className={
              isDark
                ? 'rounded-lg border border-white/10 bg-slate-900/90 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-100'
                : 'rounded-lg border border-black/10 bg-white/90 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-900'
            }
          >
            {MINI_SYMBOLS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div
            className={
              isDark
                ? 'flex items-center gap-0.5 rounded-lg border border-white/10 bg-slate-900/70 p-0.5'
                : 'flex items-center gap-0.5 rounded-lg border border-black/10 bg-white/80 p-0.5'
            }
          >
            {MINI_TFS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTf(t)}
                className={
                  tf === t
                    ? 'rounded bg-sky-500 px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white'
                    : 'rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase opacity-70 hover:opacity-100'
                }
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="button"
            title="Auto-fit price scale"
            onClick={() => {
              seriesRef.current?.priceScale().applyOptions({ autoScale: true });
              chartRef.current?.timeScale().scrollToRealTime();
            }}
            className="rounded px-1.5 py-0.5 text-[9.5px] font-semibold opacity-70 hover:bg-current/10 hover:opacity-100"
          >
            auto
          </button>
          {loading ? <span className="text-[10px] opacity-60">Loading…</span> : null}
        </div>
        {last ? (
          <span className="tabular-nums opacity-85">
            O {last.open.toFixed(2)} · H {last.high.toFixed(2)} · L {last.low.toFixed(2)} ·{' '}
            <strong className={last.close >= last.open ? 'text-emerald-500' : 'text-rose-500'}>
              {last.close.toFixed(2)}
            </strong>
          </span>
        ) : null}
      </div>
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
