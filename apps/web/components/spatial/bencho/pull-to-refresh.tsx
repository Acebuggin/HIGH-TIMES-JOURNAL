'use client';

/* Adapted from Bencho Pull to Refresh by Lorenzo Cabra - https://bencho.dev/blocks/pull (MIT License - https://bencho.dev/licence) */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  AlertCircle,
  ArrowDown,
  Check,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type PullToRefreshStatus =
  | 'idle'
  | 'pulling'
  | 'ready'
  | 'loading'
  | 'success'
  | 'error';

export interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
  threshold?: number;
  className?: string;
  disabled?: boolean;
  refreshLabel?: string;
}

const DEFAULT_THRESHOLD = 68;
const PULL_SLOP_PX = 6;
const LOADING_HOLD_OFFSET = 40;
const SUCCESS_RESET_MS = 1400;

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [role="slider"], [role="tab"], [data-no-pull="true"]';

function applyElasticResistance(deltaY: number, threshold: number): number {
  if (deltaY <= 0) return 0;
  const maxPull = threshold * 1.65;
  if (deltaY <= threshold) {
    return deltaY * 0.72;
  }
  const excess = deltaY - threshold;
  const base = threshold * 0.72;
  const remaining = maxPull - base;
  return base + remaining * (1 - Math.exp(-excess / (threshold * 1.25)));
}

export function PullToRefresh({
  onRefresh,
  children,
  threshold = DEFAULT_THRESHOLD,
  className,
  disabled = false,
  refreshLabel = 'Refresh balance',
}: PullToRefreshProps) {
  const prefersReducedMotion = useReducedMotion();
  const [status, setStatus] = useState<PullToRefreshStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const activePointerIdRef = useRef<number | null>(null);
  const isPullingRef = useRef(false);
  const hasCapturedRef = useRef(false);
  const isRefreshingRef = useRef(false);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pullY = useMotionValue(0);
  const indicatorOpacity = useTransform(pullY, [0, 14, threshold * 0.6], [0, 0.5, 1]);
  const arrowRotation = useTransform(pullY, [0, threshold * 0.72], [0, 180]);

  const springTo = useCallback(
    (target: number) => {
      if (prefersReducedMotion) {
        pullY.set(target);
        return;
      }
      animate(pullY, target, {
        type: 'spring',
        stiffness: 380,
        damping: 32,
        mass: 0.8,
      });
    },
    [prefersReducedMotion, pullY],
  );

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const releaseCaptureIfNeeded = useCallback(
    (target: EventTarget | null, pointerId: number | null) => {
      if (!hasCapturedRef.current || pointerId === null) return;
      hasCapturedRef.current = false;
      const el = target as HTMLElement | null;
      if (el && typeof el.releasePointerCapture === 'function') {
        try {
          if (el.hasPointerCapture(pointerId)) {
            el.releasePointerCapture(pointerId);
          }
        } catch {
          // Pointer may already be released by browser
        }
      }
    },
    [],
  );

  const cancelPullGesture = useCallback(
    (target: EventTarget | null, pointerId: number | null) => {
      isPullingRef.current = false;
      activePointerIdRef.current = null;
      releaseCaptureIfNeeded(target, pointerId);
      if (!isRefreshingRef.current) {
        springTo(0);
        setStatus((prev) =>
          prev === 'pulling' || prev === 'ready' ? 'idle' : prev,
        );
      }
    },
    [releaseCaptureIfNeeded, springTo],
  );

  const triggerRefresh = useCallback(async () => {
    if (disabled || isRefreshingRef.current) return;

    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }

    isRefreshingRef.current = true;
    setErrorMessage(null);
    setStatus('loading');
    springTo(LOADING_HOLD_OFFSET);

    try {
      await onRefresh();
      setStatus('success');
      springTo(0);
      successTimerRef.current = setTimeout(() => {
        setStatus((prev) => (prev === 'success' ? 'idle' : prev));
      }, SUCCESS_RESET_MS);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to refresh data.';
      setErrorMessage(message);
      setStatus('error');
      springTo(0);
    } finally {
      isRefreshingRef.current = false;
    }
  }, [disabled, onRefresh, springTo]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isRefreshingRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest(INTERACTIVE_SELECTOR)) return;

    const container = containerRef.current;
    if (container && container.scrollTop > 0) return;

    activePointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    isPullingRef.current = false;
    hasCapturedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isRefreshingRef.current) return;
    if (activePointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (!isPullingRef.current) {
      if (dy <= PULL_SLOP_PX) return;
      // If user is swiping horizontally (e.g. scrubbing), abort pull detection
      if (Math.abs(dx) > Math.abs(dy)) {
        activePointerIdRef.current = null;
        return;
      }
      const container = containerRef.current;
      if (container && container.scrollTop > 0) {
        activePointerIdRef.current = null;
        return;
      }
      isPullingRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
        hasCapturedRef.current = true;
      } catch {
        hasCapturedRef.current = false;
      }
    }

    const damped = applyElasticResistance(dy, threshold);
    pullY.set(damped);
    setStatus(damped >= threshold * 0.72 ? 'ready' : 'pulling');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;

    const wasPulling = isPullingRef.current;
    const currentPull = pullY.get();
    isPullingRef.current = false;
    activePointerIdRef.current = null;
    releaseCaptureIfNeeded(e.currentTarget, e.pointerId);

    if (!wasPulling || disabled || isRefreshingRef.current) {
      return;
    }

    if (currentPull >= threshold * 0.72) {
      void triggerRefresh();
    } else {
      springTo(0);
      setStatus('idle');
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId || isPullingRef.current) {
      cancelPullGesture(e.currentTarget, e.pointerId);
    }
  };

  const handleLostPointerCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hasCapturedRef.current || isPullingRef.current) {
      hasCapturedRef.current = false;
      cancelPullGesture(e.currentTarget, e.pointerId);
    }
  };

  const isLoading = status === 'loading';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
      style={{ touchAction: 'pan-y' }}
      className={cn('relative overflow-hidden select-none', className)}
    >
      {/* Screen-reader status announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {status === 'loading' && 'Refreshing data'}
        {status === 'success' && 'Data updated'}
        {status === 'error' && `Refresh failed: ${errorMessage ?? 'Unknown error'}`}
      </div>

      {/* Pull-to-refresh indicator layer */}
      <motion.div
        aria-hidden="true"
        style={{
          opacity: isLoading ? 1 : indicatorOpacity,
        }}
        className="pointer-events-none absolute top-2 right-0 left-0 z-10 flex items-center justify-center"
      >
        <div className="inline-flex items-center gap-1.5 rounded-full border border-current/12 bg-current/[0.06] px-2.5 py-1 text-[11px] font-medium backdrop-blur-md">
          {isLoading ? (
            <>
              <Loader2
                className={cn(
                  'h-3 w-3',
                  !prefersReducedMotion && 'animate-spin',
                )}
              />
              <span>Refreshing…</span>
            </>
          ) : status === 'ready' ? (
            <>
              <motion.span style={{ rotate: arrowRotation }} className="inline-flex">
                <ArrowDown className="h-3 w-3" />
              </motion.span>
              <span>Release to refresh</span>
            </>
          ) : (
            <>
              <motion.span style={{ rotate: arrowRotation }} className="inline-flex">
                <ArrowDown className="h-3 w-3" />
              </motion.span>
              <span>Pull to refresh</span>
            </>
          )}
        </div>
      </motion.div>

      {/* Dedicated keyboard-accessible refresh trigger */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        {status === 'success' ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-3 w-3" />
            Updated
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => void triggerRefresh()}
          disabled={disabled || isLoading}
          aria-label={refreshLabel}
          title={refreshLabel}
          className={cn(
            'inline-flex h-7 w-7 items-center justify-center rounded-lg border border-current/12 bg-current/[0.04] transition-colors',
            'hover:bg-current/[0.1] disabled:cursor-not-allowed disabled:opacity-50',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50',
          )}
        >
          <RefreshCw
            className={cn(
              'h-3.5 w-3.5',
              isLoading && !prefersReducedMotion && 'animate-spin',
            )}
          />
        </button>
      </div>

      {/* Elastic translated content */}
      <motion.div style={{ y: pullY }}>
        {status === 'error' ? (
          <div
            role="alert"
            className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-600 dark:text-rose-400"
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage ?? 'Refresh failed.'}</span>
            </span>
            <button
              type="button"
              onClick={() => void triggerRefresh()}
              disabled={disabled || isLoading}
              className="shrink-0 rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/50"
            >
              Retry
            </button>
          </div>
        ) : null}

        {children}
      </motion.div>
    </div>
  );
}
