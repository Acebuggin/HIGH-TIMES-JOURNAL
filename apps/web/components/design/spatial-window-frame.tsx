'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface SpatialWindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
}

export interface SpatialWindowFrameProps {
  id: string;
  title: string;
  badge?: string;
  tier: 'primary' | 'secondary';
  active: boolean;
  rect: SpatialWindowRect;
  compact: boolean;
  editable?: boolean;
  onFocus: (id: string) => void;
  onDragEnd: (id: string, next: { x: number; y: number }) => void;
  onResizeEnd: (id: string, next: { width: number; height: number }) => void;
  onMinimize: (id: string) => void;
  children: React.ReactNode;
}

const GRID_STEP = 16;
const MIN_WIDTH = 260;
const MIN_HEIGHT = 180;

function snapToGrid(value: number): number {
  return Math.round(value / GRID_STEP) * GRID_STEP;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

export function SpatialWindowFrame({
  id,
  title,
  badge,
  tier,
  active,
  rect,
  compact,
  editable = false,
  onFocus,
  onDragEnd,
  onResizeEnd,
  onMinimize,
  children,
}: SpatialWindowFrameProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduceMotion = mounted && Boolean(prefersReducedMotion);
  const frameRef = React.useRef<HTMLElement | null>(null);

  const [dragOffset, setDragOffset] = React.useState<{ dx: number; dy: number } | null>(null);
  const [resizeSize, setResizeSize] = React.useState<{ width: number; height: number } | null>(null);

  const getStageSize = React.useCallback(() => {
    const parent = frameRef.current?.parentElement;
    if (!parent) {
      return { width: 1440, height: 900 };
    }
    return {
      width: parent.clientWidth || 1440,
      height: parent.clientHeight || 900,
    };
  }, []);

  const handleHeaderPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('[data-no-drag="true"]')) return;

    onFocus(id);
    if (compact || !editable) return;

    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const baseX = rect.x;
    const baseY = rect.y;
    const stage = getStageSize();
    const maxX = Math.max(0, stage.width - rect.width);
    const maxY = Math.max(0, stage.height - rect.height);

    let latestX = baseX;
    let latestY = baseY;

    const handleMove = (moveEvent: PointerEvent) => {
      const nextX = clamp(baseX + (moveEvent.clientX - startX), 0, maxX);
      const nextY = clamp(baseY + (moveEvent.clientY - startY), 0, maxY);
      latestX = nextX;
      latestY = nextY;
      setDragOffset({ dx: nextX - baseX, dy: nextY - baseY });
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      setDragOffset(null);
      const snappedX = clamp(snapToGrid(latestX), 0, maxX);
      const snappedY = clamp(snapToGrid(latestY), 0, maxY);
      onDragEnd(id, { x: snappedX, y: snappedY });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleResizePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || compact || !editable) return;
    event.stopPropagation();
    event.preventDefault();
    onFocus(id);

    const startX = event.clientX;
    const startY = event.clientY;
    const baseW = rect.width;
    const baseH = rect.height;
    const stage = getStageSize();
    const maxW = Math.max(MIN_WIDTH, stage.width - rect.x);
    const maxH = Math.max(MIN_HEIGHT, stage.height - rect.y);

    let latestW = baseW;
    let latestH = baseH;

    const handleMove = (moveEvent: PointerEvent) => {
      latestW = clamp(baseW + (moveEvent.clientX - startX), MIN_WIDTH, maxW);
      latestH = clamp(baseH + (moveEvent.clientY - startY), MIN_HEIGHT, maxH);
      setResizeSize({ width: latestW, height: latestH });
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      setResizeSize(null);
      const snappedW = clamp(snapToGrid(latestW), MIN_WIDTH, maxW);
      const snappedH = clamp(snapToGrid(latestH), MIN_HEIGHT, maxH);
      onResizeEnd(id, { width: snappedW, height: snappedH });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const currentX = rect.x + (dragOffset?.dx ?? 0);
  const currentY = rect.y + (dragOffset?.dy ?? 0);
  const currentWidth = resizeSize?.width ?? rect.width;
  const currentHeight = resizeSize?.height ?? rect.height;

  const springTransition = reduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.8 };

  return (
    <motion.section
      ref={frameRef}
      data-window-id={id}
      data-tier={tier}
      data-active={active ? 'true' : 'false'}
      data-editable={editable && !compact ? 'true' : 'false'}
      onPointerDown={() => onFocus(id)}
      initial={false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
      transition={springTransition}
      style={
        compact
          ? { zIndex: rect.z }
          : {
              position: 'absolute',
              left: currentX,
              top: currentY,
              width: currentWidth,
              height: currentHeight,
              zIndex: rect.z,
            }
      }
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border transition-[box-shadow,border-color,opacity,background-color] duration-150',
        tier === 'primary' ? 'sl-win-primary' : 'sl-win-secondary',
        active ? 'sl-win-active' : 'sl-win-inactive',
        compact ? 'relative w-full min-h-[260px]' : 'select-none',
        editable && !compact && 'ring-1 ring-current/25',
      )}
    >
      <header
        onPointerDown={handleHeaderPointerDown}
        className={cn(
          'flex h-[34px] shrink-0 items-center justify-between border-b border-white/10 px-3',
          !compact && editable ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'h-1.5 w-1.5 shrink-0 rounded-full transition-colors',
              active ? 'bg-emerald-400' : 'bg-slate-400/50',
            )}
          />
          <h2 className="truncate text-[11.5px] font-medium tracking-tight text-current">
            {title}
          </h2>
          {badge ? (
            <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] leading-none opacity-80">
              {badge}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          data-no-drag="true"
          aria-label={`Minimize ${title}`}
          title={`Minimize ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            onMinimize(id);
          }}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs leading-none opacity-65 transition hover:bg-white/10 hover:opacity-100"
        >
          −
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>

      {!compact && editable ? (
        <button
          type="button"
          data-no-drag="true"
          aria-label={`Resize ${title}`}
          onPointerDown={handleResizePointerDown}
          className="absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize opacity-55 transition-opacity hover:opacity-100"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 border-r border-b border-current"
          />
        </button>
      ) : null}
    </motion.section>
  );
}
