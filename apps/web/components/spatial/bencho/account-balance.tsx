'use client';

/* Adapted from Bencho Balance by Lorenzo Cabra - https://bencho.dev/blocks/pull (MIT License - https://bencho.dev/licence) */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn, money } from '@/lib/utils';
import { PullToRefresh } from './pull-to-refresh';

export type AccountBalanceRange = '7D' | '30D' | '90D' | 'ALL';

export interface AccountBalancePoint {
  date: string;
  balance: number;
  label?: string;
}

export interface AccountBalanceProps {
  series: AccountBalancePoint[];
  onRefresh: () => Promise<void>;
  currency?: string;
  accountLabel?: string;
  range?: AccountBalanceRange;
  onRangeChange?: (range: AccountBalanceRange) => void;
  compact?: boolean;
  className?: string;
}

const RANGES: readonly AccountBalanceRange[] = ['7D', '30D', '90D', 'ALL'];
const RANGE_DAYS: Record<Exclude<AccountBalanceRange, 'ALL'>, number> = {
  '7D': 7,
  '30D': 30,
  '90D': 90,
};

const SVG_WIDTH = 520;
const SVG_HEIGHT = 176;
const PAD_X = 8;
const PAD_Y = 14;

function filterSeriesByRange(
  series: AccountBalancePoint[],
  range: AccountBalanceRange,
): AccountBalancePoint[] {
  if (range === 'ALL' || series.length <= 2) return series;
  const days = RANGE_DAYS[range];
  const lastDateMs = Date.parse(series[series.length - 1].date);

  if (Number.isFinite(lastDateMs)) {
    const cutoff = lastDateMs - days * 24 * 60 * 60 * 1000;
    const filtered = series.filter((pt) => {
      const ms = Date.parse(pt.date);
      return Number.isFinite(ms) ? ms >= cutoff : true;
    });
    if (filtered.length >= 2) return filtered;
  }

  return series.slice(-Math.min(series.length, days));
}

function formatShortDate(dateStr: string): string {
  const ms = Date.parse(dateStr);
  if (!Number.isFinite(ms)) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(ms));
}

export function AccountBalance({
  series,
  onRefresh,
  currency = 'USD',
  accountLabel = 'Account Balance',
  range: controlledRange,
  onRangeChange,
  compact = false,
  className,
}: AccountBalanceProps) {
  const rawPrefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const prefersReducedMotion = mounted && Boolean(rawPrefersReducedMotion);
  const gradientId = useId();
  const tabListId = useId();

  const [uncontrolledRange, setUncontrolledRange] =
    useState<AccountBalanceRange>('30D');
  const activeRange = controlledRange ?? uncontrolledRange;

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);
  const chartRef = useRef<HTMLDivElement>(null);

  const filteredSeries = useMemo(
    () => filterSeriesByRange(series, activeRange),
    [series, activeRange],
  );

  const handleRangeSelect = (nextRange: AccountBalanceRange) => {
    setScrubIndex(null);
    if (controlledRange === undefined) {
      setUncontrolledRange(nextRange);
    }
    onRangeChange?.(nextRange);
  };

  const chartGeometry = useMemo(() => {
    const count = filteredSeries.length;
    if (count === 0) {
      return {
        points: [] as Array<{ x: number; y: number; point: AccountBalancePoint }>,
        polylinePoints: '',
        areaPath: '',
      };
    }

    const values = filteredSeries.map((p) => p.balance);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal;
    const innerWidth = SVG_WIDTH - PAD_X * 2;
    const innerHeight = SVG_HEIGHT - PAD_Y * 2;

    const points = filteredSeries.map((point, index) => {
      const x =
        count === 1
          ? PAD_X + innerWidth / 2
          : PAD_X + (index / (count - 1)) * innerWidth;
      const y =
        span === 0
          ? PAD_Y + innerHeight / 2
          : PAD_Y + innerHeight - ((point.balance - minVal) / span) * innerHeight;
      return { x, y, point };
    });

    const polylinePoints = points
      .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(' ');

    const first = points[0];
    const last = points[points.length - 1];
    const baselineY = (SVG_HEIGHT - PAD_Y / 2).toFixed(2);
    const lineSegments = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
      .join(' ');
    const areaPath = `${lineSegments} L ${last.x.toFixed(2)} ${baselineY} L ${first.x.toFixed(2)} ${baselineY} Z`;

    return { points, polylinePoints, areaPath };
  }, [filteredSeries]);

  const latestIndex = Math.max(0, filteredSeries.length - 1);
  const clampedScrubIndex =
    scrubIndex !== null && scrubIndex >= 0 && scrubIndex < filteredSeries.length
      ? scrubIndex
      : null;
  const isScrubbing = clampedScrubIndex !== null;
  const activeIndex = clampedScrubIndex ?? latestIndex;

  const firstPoint = filteredSeries[0];
  const activePoint = filteredSeries[activeIndex];
  const activeCoord = chartGeometry.points[activeIndex];

  const delta =
    firstPoint && activePoint ? activePoint.balance - firstPoint.balance : 0;
  const deltaPct =
    firstPoint && activePoint && firstPoint.balance !== 0
      ? (delta / Math.abs(firstPoint.balance)) * 100
      : 0;
  const isPositive = delta >= 0;

  const updateScrubFromClientX = (clientX: number) => {
    const el = chartRef.current;
    if (!el || filteredSeries.length === 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (filteredSeries.length - 1));
    setScrubIndex(idx);
  };

  const handleChartPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (filteredSeries.length === 0) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    isScrubbingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if capture is unavailable
    }
    updateScrubFromClientX(e.clientX);
  };

  const handleChartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (filteredSeries.length === 0) return;
    if (e.pointerType === 'mouse' || isScrubbingRef.current) {
      updateScrubFromClientX(e.clientX);
    }
  };

  const endChartScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    isScrubbingRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setScrubIndex(null);
  };

  const handleChartKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (filteredSeries.length === 0) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setScrubIndex((prev) => Math.max(0, (prev ?? latestIndex) - 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setScrubIndex((prev) =>
        Math.min(latestIndex, (prev ?? latestIndex) + 1),
      );
    } else if (e.key === 'Home') {
      e.preventDefault();
      setScrubIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setScrubIndex(latestIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setScrubIndex(null);
    }
  };

  return (
    <section
      aria-label={accountLabel}
      className={cn(
        'sl-win-secondary rounded-2xl border border-current/12',
        className,
      )}
    >
      <PullToRefresh onRefresh={onRefresh} refreshLabel={`Refresh ${accountLabel}`}>
        <div className={compact ? 'p-1' : 'p-4 sm:p-5'}>
          {/* Header & Synchronized Range Tabs */}
          <div className={cn('flex flex-wrap items-start justify-between pr-9', compact ? 'gap-2' : 'gap-3')}>
            <div>
              <p className="text-[11px] font-semibold tracking-wider uppercase opacity-60">
                {accountLabel}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className={cn('font-semibold tracking-tight tabular-nums', compact ? 'text-xl' : 'text-2xl sm:text-[28px]')}>
                  {activePoint ? money(activePoint.balance, currency) : '—'}
                </span>
                {activePoint && firstPoint ? (
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11.5px] font-medium tabular-nums',
                      isPositive
                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                    )}
                  >
                    {money(delta, currency, true)} (
                    {deltaPct >= 0 ? '+' : ''}
                    {deltaPct.toFixed(2)}%)
                  </span>
                ) : null}
              </div>

              {/* Explicit Scrubbed vs Latest Recorded Balance Label */}
              <div className="mt-1 flex items-center gap-1.5 text-[11px] opacity-65">
                <span
                  className={cn(
                    'inline-block h-1.5 w-1.5 rounded-full',
                    isScrubbing ? 'bg-amber-500' : 'bg-emerald-500',
                  )}
                />
                <span>
                  {activePoint
                    ? isScrubbing
                      ? `Scrubbed · ${activePoint.label ?? formatShortDate(activePoint.date)}`
                      : `Latest recorded · ${activePoint.label ?? formatShortDate(activePoint.date)}`
                    : 'No recorded balance'}
                </span>
              </div>
            </div>

            {/* Synchronized Segmented Range Control */}
            <div
              role="tablist"
              aria-label="Balance time range"
              className="inline-flex items-center gap-0.5 rounded-xl border border-current/12 bg-current/[0.04] p-0.5"
            >
              {RANGES.map((r) => {
                const selected = r === activeRange;
                return (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleRangeSelect(r)}
                    className={cn(
                      'relative rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50',
                      selected
                        ? 'opacity-100'
                        : 'opacity-60 hover:opacity-90',
                    )}
                  >
                    {selected ? (
                      <motion.span
                        layoutId={prefersReducedMotion ? undefined : tabListId}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                        className="absolute inset-0 rounded-lg border border-current/15 bg-current/[0.09]"
                      />
                    ) : null}
                    <span className="relative z-10">{r}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrubbable Linear Polyline SVG Chart */}
          <div className={compact ? 'mt-2' : 'mt-4'}>
            {filteredSeries.length === 0 ? (
              <div className={cn('flex items-center justify-center rounded-xl border border-dashed border-current/15 text-xs opacity-60', compact ? 'h-[108px]' : 'h-[176px]')}>
                No balance history recorded for this range.
              </div>
            ) : (
              <div
                ref={chartRef}
                data-no-pull="true"
                role="slider"
                tabIndex={0}
                aria-label={`${accountLabel} history`}
                aria-valuemin={0}
                aria-valuemax={Math.max(0, filteredSeries.length - 1)}
                aria-valuenow={activeIndex}
                aria-valuetext={
                  activePoint
                    ? `${activePoint.label ?? formatShortDate(activePoint.date)}: ${money(activePoint.balance, currency)}`
                    : undefined
                }
                onPointerDown={handleChartPointerDown}
                onPointerMove={handleChartPointerMove}
                onPointerUp={endChartScrub}
                onPointerCancel={endChartScrub}
                onPointerLeave={endChartScrub}
                onKeyDown={handleChartKeyDown}
                style={{ touchAction: 'none' }}
                className="relative cursor-crosshair rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50"
              >
                <svg
                  viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                  className={cn('w-full overflow-visible', compact ? 'h-[108px]' : 'h-[176px]')}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={isPositive ? '#10b981' : '#f43f5e'}
                        stopOpacity="0.22"
                      />
                      <stop
                        offset="100%"
                        stopColor={isPositive ? '#10b981' : '#f43f5e'}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {/* Area under exact linear segments */}
                  <path d={chartGeometry.areaPath} fill={`url(#${gradientId})`} />

                  {/* Exact recorded linear polyline (no Catmull-Rom overshoot) */}
                  <polyline
                    fill="none"
                    stroke={isPositive ? '#10b981' : '#f43f5e'}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={chartGeometry.polylinePoints}
                  />

                  {/* Active / Scrubbed crosshair & point marker */}
                  {activeCoord ? (
                    <>
                      {isScrubbing ? (
                        <line
                          x1={activeCoord.x}
                          y1={PAD_Y / 2}
                          x2={activeCoord.x}
                          y2={SVG_HEIGHT - PAD_Y / 2}
                          stroke="currentColor"
                          strokeOpacity="0.25"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                      ) : null}
                      <circle
                        cx={activeCoord.x}
                        cy={activeCoord.y}
                        r={isScrubbing ? 4.5 : 3.25}
                        fill={isPositive ? '#10b981' : '#f43f5e'}
                        stroke="currentColor"
                        strokeOpacity="0.2"
                        strokeWidth="1.5"
                      />
                    </>
                  ) : null}
                </svg>

                {/* X-axis boundary labels */}
                {filteredSeries.length >= 2 ? (
                  <div className="mt-1 flex items-center justify-between text-[10.5px] opacity-50 tabular-nums">
                    <span>{formatShortDate(filteredSeries[0].date)}</span>
                    <span>
                      {formatShortDate(
                        filteredSeries[filteredSeries.length - 1].date,
                      )}
                    </span>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </PullToRefresh>
    </section>
  );
}
