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

function fmtEstTick(ts: number, tickType: TickMarkType): string {
  const d = new Date(ts * 1000);
  if (tickType === TickMarkType.DayOfMonth || tickType === TickMarkType.Month) {
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'America/New_York',
    });
  }
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/New_York',
  });
}

export function BacktestMiniChart({
  symbol,
  month,
  tf,
  replayTime,
  height = 240,
}: {
  symbol: CmeSymbol;
  month: string;
  tf: BacktestTimeframe;
  replayTime: number | null;
  height?: number;
}) {
  const { theme } = useTheme();
  const isDark = theme === 'midnight';
  const [bars, setBars] = React.useState<OhlcvBar[]>([]);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const seriesRef = React.useRef<ISeriesApi<'Candlestick'> | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/backtest/candles?symbol=${encodeURIComponent(symbol)}&month=${encodeURIComponent(month)}&tf=${encodeURIComponent(tf)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { bars?: OhlcvBar[] } | null) => {
        if (!cancelled && data?.bars) setBars(data.bars);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol, month, tf]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = createChart(el, {
      width: el.clientWidth,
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
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickType: TickMarkType) =>
          typeof time === 'number' ? fmtEstTick(time, tickType) : String(time),
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderUpColor: '#10b981',
      borderDownColor: '#f43f5e',
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e',
    });
    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0) chart.applyOptions({ width: el.clientWidth });
    });
    ro.observe(el);
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [isDark, height]);

  const syncedBars = React.useMemo(() => {
    if (!replayTime) return bars.slice(0, 120);
    const filtered = bars.filter((b) => b.time <= replayTime);
    return filtered.length > 0 ? filtered : bars.slice(0, 1);
  }, [bars, replayTime]);

  React.useEffect(() => {
    const s = seriesRef.current;
    if (!s || syncedBars.length === 0) return;
    s.setData(
      syncedBars.map((b) => ({
        time: b.time as UTCTimestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      }))
    );
  }, [syncedBars]);

  const last = syncedBars[syncedBars.length - 1];

  return (
    <div className="sl-win-secondary rounded-2xl p-2.5">
      <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
        <span className="font-bold text-[color:var(--color-ink)]">
          {symbol} · {tf.toUpperCase()}
        </span>
        {last ? (
          <span className="tabular-nums opacity-75">
            {last.close.toFixed(2)}
          </span>
        ) : null}
      </div>
      <div ref={containerRef} className="w-full" />
    </div>
  );
}
