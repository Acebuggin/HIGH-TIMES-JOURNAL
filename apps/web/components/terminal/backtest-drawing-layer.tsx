'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Brush,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  MessageSquare,
  Minus,
  MoveHorizontal,
  PenLine,
  Percent,
  Pin,
  Play,
  Ruler,
  Scissors,
  Square,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type DrawingTool =
  | 'crosshair'
  | 'cut'
  | 'trendline'
  | 'ray'
  | 'extended_line'
  | 'hline'
  | 'vline'
  | 'box'
  | 'arrow'
  | 'fib'
  | 'abcd'
  | 'long_rr'
  | 'short_rr'
  | 'measure'
  | 'price_range'
  | 'brush'
  | 'text'
  | 'callout';

export interface ChartAnchor {
  logical: number;
  price: number;
}

export interface DrawingStyle {
  color?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  showMidline?: boolean;
  locked?: boolean;
}

export type ChartDrawing =
  | ({ id: string; kind: 'hline'; price: number } & DrawingStyle)
  | ({ id: string; kind: 'vline'; logical: number } & DrawingStyle)
  | ({ id: string; kind: 'text'; a: ChartAnchor; label: string } & DrawingStyle)
  | ({ id: string; kind: 'callout'; a: ChartAnchor; b: ChartAnchor; label: string } & DrawingStyle)
  | ({ id: string; kind: 'trendline'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'ray'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'extended_line'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'box'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'arrow'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'fib'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'long_rr'; a: ChartAnchor; b: ChartAnchor; slPrice?: number } & DrawingStyle)
  | ({ id: string; kind: 'short_rr'; a: ChartAnchor; b: ChartAnchor; slPrice?: number } & DrawingStyle)
  | ({ id: string; kind: 'measure'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'price_range'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'brush'; points: ChartAnchor[] } & DrawingStyle)
  | ({ id: string; kind: 'abcd'; points: ChartAnchor[] } & DrawingStyle);

export type DragHandleTarget =
  | { type: 'move' }
  | { type: 'a' }
  | { type: 'b' }
  | { type: 'sl' }
  | { type: 'point'; index: number };

export interface ProjectedDrawing extends DrawingStyle {
  id: string;
  kind: ChartDrawing['kind'];
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  price1: number;
  price2: number;
  logical1: number;
  logical2: number;
  slY?: number;
  slPrice?: number;
  label?: string;
  pts?: { x: number; y: number; price: number }[];
}

export const TOOL_DEFS: {
  id: DrawingTool;
  group: 'cursor' | 'lines' | 'fib' | 'projection' | 'shapes' | 'annotate';
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'crosshair', group: 'cursor', label: 'Crosshair', hint: 'Click any drawing to select/drag/edit, or right-click chart to trade', icon: Crosshair },
  { id: 'trendline', group: 'lines', label: 'Trendline', hint: 'Drag or click 2 points to draw trendline', icon: TrendingUp },
  { id: 'ray', group: 'lines', label: 'Trend Ray', hint: 'Drag or click 2 points to project ray forward', icon: ArrowRight },
  { id: 'extended_line', group: 'lines', label: 'Extended Line', hint: 'Drag or click 2 points to extend infinitely', icon: MoveHorizontal },
  { id: 'hline', group: 'lines', label: 'Horizontal Line', hint: 'Click chart for selectable S/R level', icon: Minus },
  { id: 'vline', group: 'lines', label: 'Vertical Line', hint: 'Click bar to mark session time', icon: Minus },
  { id: 'fib', group: 'fib', label: 'Fib Retracement', hint: 'Drag or click swing high & low for 0.382 / 0.5 / 0.618 / 0.786', icon: Percent },
  { id: 'abcd', group: 'fib', label: 'ABCD Pattern', hint: 'Click 4 swing points (A, B, C, D)', icon: TrendingUp },
  { id: 'long_rr', group: 'projection', label: 'Long Position RR', hint: 'Drag or click entry then target (drag SL handle to customize R:R)', icon: TrendingUp },
  { id: 'short_rr', group: 'projection', label: 'Short Position RR', hint: 'Drag or click entry then target (drag SL handle to customize R:R)', icon: TrendingDown },
  { id: 'measure', group: 'projection', label: 'Measure Ruler', hint: 'Drag or click 2 points to measure points, ticks & bars', icon: Ruler },
  { id: 'price_range', group: 'projection', label: 'Price Range', hint: 'Drag or click 2 points for vertical price range & %', icon: ArrowUpDown },
  { id: 'box', group: 'shapes', label: 'Zone / Box', hint: 'Drag or click 2 corners for FVG / Order Block', icon: Square },
  { id: 'arrow', group: 'shapes', label: 'Arrow', hint: 'Drag or click 2 points for directional arrow', icon: ArrowUpRight },
  { id: 'brush', group: 'shapes', label: 'Brush', hint: 'Click and drag to sketch freely on chart', icon: Brush },
  { id: 'text', group: 'annotate', label: 'Text Note', hint: 'Click chart to drop an inline text annotation', icon: Type },
  { id: 'callout', group: 'annotate', label: 'Callout', hint: 'Drag or click anchor then label for callout note', icon: MessageSquare },
  { id: 'cut', group: 'cursor', label: 'Replay Cut', hint: 'Click any candle to jump replay there', icon: Scissors },
];

const GROUPS: { id: 'lines' | 'fib' | 'projection' | 'shapes' | 'annotate'; label: string }[] = [
  { id: 'lines', label: 'Lines & Rays' },
  { id: 'fib', label: 'Fib & Patterns' },
  { id: 'projection', label: 'Long / Short & Measure' },
  { id: 'shapes', label: 'Boxes, Arrows & Brush' },
  { id: 'annotate', label: 'Text & Callouts' },
];

const FIB_LEVELS = [0, 0.382, 0.5, 0.618, 0.786, 1];
const SWATCHES = ['#38bdf8', '#10b981', '#f43f5e', '#f59e0b', '#a855f7', '#94a3b8'];

export const DrawingToolRail = React.memo(function DrawingToolRail({
  tool,
  setTool,
  favorites,
  toggleFavorite,
  magnet,
  setMagnet,
  stayInDrawingMode,
  setStayInDrawingMode,
  lockDrawings,
  setLockDrawings,
  hideDrawings,
  setHideDrawings,
  onUndo,
  onClear,
  hasDrawings,
  accentColor,
  isDark = false,
}: {
  tool: DrawingTool;
  setTool: (t: DrawingTool) => void;
  favorites: DrawingTool[];
  toggleFavorite: (t: DrawingTool) => void;
  magnet: boolean;
  setMagnet: (v: boolean) => void;
  stayInDrawingMode: boolean;
  setStayInDrawingMode: (v: boolean) => void;
  lockDrawings: boolean;
  setLockDrawings: (v: boolean) => void;
  hideDrawings: boolean;
  setHideDrawings: (v: boolean) => void;
  onUndo: () => void;
  onClear: () => void;
  hasDrawings: boolean;
  accentColor: string;
  isDark?: boolean;
}) {
  const [openGroup, setOpenGroup] = React.useState<{ id: string; top: number; left: number } | null>(null);
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!openGroup) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        railRef.current &&
        !railRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpenGroup(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenGroup(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openGroup]);

  return (
    <div
      ref={railRef}
      className="relative z-30 mr-2 flex w-11 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-r border-current/10 pr-2 pt-2 pb-10"
    >
      <button
        type="button"
        title="Crosshair (click any drawing to select/drag/edit)"
        aria-label="Crosshair"
        onClick={() => {
          setTool('crosshair');
          setOpenGroup(null);
        }}
        style={tool === 'crosshair' ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Crosshair className="h-4 w-4" />
      </button>

      {GROUPS.map((g) => {
        const items = TOOL_DEFS.filter((d) => d.group === g.id);
        const activeInGroup = items.find((d) => d.id === tool) ?? items[0]!;
        const Icon = activeInGroup.icon;
        const isGroupActive = items.some((d) => d.id === tool);
        const isOpen = openGroup?.id === g.id;

        return (
          <div key={g.id} className="relative flex shrink-0 items-center">
            <button
              type="button"
              title={`${g.label}: ${activeInGroup.label}`}
              aria-label={activeInGroup.label}
              onClick={() => setTool(activeInGroup.id)}
              style={isGroupActive ? { backgroundColor: accentColor, color: '#fff' } : undefined}
              className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
            >
              <Icon className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={`Open ${g.label} menu`}
              aria-label={`Open ${g.label} menu`}
              onClick={(e) => {
                if (isOpen) {
                  setOpenGroup(null);
                } else {
                  const r = e.currentTarget.getBoundingClientRect();
                  setOpenGroup({
                    id: g.id,
                    top: Math.min(window.innerHeight - 220, Math.max(12, r.top - 16)),
                    left: r.right + 8,
                  });
                }
              }}
              className="absolute -right-1 bottom-0.5 grid h-3.5 w-3.5 place-items-center rounded bg-[color:var(--color-surface-elevated)] text-[8px] leading-none text-[color:var(--color-muted)] shadow hover:text-[color:var(--color-ink)]"
            >
              ▸
            </button>

            {isOpen && typeof document !== 'undefined'
              ? createPortal(
                  <div
                    ref={popoverRef}
                    style={{ top: openGroup.top, left: openGroup.left }}
                    className={cn(
                      'sl-popover fixed z-[260] w-56 rounded-2xl border border-[color:var(--color-line)] p-1.5 shadow-2xl backdrop-blur-xl',
                      isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
                    )}
                  >
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                      {g.label}
                    </div>
                    <div className="space-y-0.5">
                      {items.map((item) => {
                        const ItemIcon = item.icon;
                        const starred = favorites.includes(item.id);
                        const active = tool === item.id;
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              'flex items-center justify-between rounded-xl px-2 py-1.5 text-[12px] transition',
                              active
                                ? 'bg-[color:var(--color-accent-soft)] font-semibold text-[color:var(--color-ink)]'
                                : 'hover:bg-current/5'
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setTool(item.id);
                                setOpenGroup(null);
                              }}
                              className="flex flex-1 items-center gap-2 text-left"
                            >
                              <ItemIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Star ${item.label}`}
                              title={starred ? 'Remove from favorites' : 'Add to favorites bar'}
                              onClick={() => toggleFavorite(item.id)}
                              className={cn(
                                'rounded p-1 transition',
                                starred ? 'text-amber-400' : 'opacity-45 hover:text-amber-400 hover:opacity-100'
                              )}
                            >
                              <Star className={cn('h-3.5 w-3.5', starred && 'fill-amber-400')} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>,
                  document.body
                )
              : null}
          </div>
        );
      })}

      <button
        type="button"
        title="Replay Cut — Click any candle to jump replay there"
        aria-label="Replay Cut"
        onClick={() => setTool(tool === 'cut' ? 'crosshair' : 'cut')}
        style={tool === 'cut' ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Scissors className="h-4 w-4" />
      </button>

      <div className="my-0.5 w-6 shrink-0 border-t border-current/10" />

      <button
        type="button"
        title={magnet ? 'Magnet ON (Snaps to OHLC)' : 'Magnet OFF (or hold Ctrl)'}
        aria-label="Toggle Magnet Snap"
        onClick={() => setMagnet(!magnet)}
        style={magnet ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Magnet className="h-4 w-4" />
      </button>

      <button
        type="button"
        title={stayInDrawingMode ? 'Stay in Drawing Mode ON' : 'Stay in Drawing Mode OFF'}
        aria-label="Toggle Stay in Drawing Mode"
        onClick={() => setStayInDrawingMode(!stayInDrawingMode)}
        style={stayInDrawingMode ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Pin className="h-4 w-4" />
      </button>

      <button
        type="button"
        title={lockDrawings ? 'Unlock All Drawings' : 'Lock All Drawings'}
        aria-label="Toggle Lock All Drawings"
        onClick={() => setLockDrawings(!lockDrawings)}
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10',
          lockDrawings && 'bg-amber-500/20 text-amber-400'
        )}
      >
        {lockDrawings ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
      </button>

      <button
        type="button"
        title={hideDrawings ? 'Show all drawings' : 'Hide all drawings'}
        aria-label="Toggle Hide Drawings"
        onClick={() => setHideDrawings(!hideDrawings)}
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10',
          hideDrawings && 'bg-amber-500/20 text-amber-400'
        )}
      >
        {hideDrawings ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>

      <button
        type="button"
        title="Undo last drawing (Ctrl+Z)"
        aria-label="Undo drawing"
        disabled={!hasDrawings}
        onClick={onUndo}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 hover:bg-current/10 disabled:opacity-35"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="Clear all drawings"
        aria-label="Clear drawings"
        disabled={!hasDrawings}
        onClick={onClear}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-current/10 text-rose-500 hover:bg-rose-500/10 disabled:opacity-35"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
});

export const FavoritesFloatingBar = React.memo(function FavoritesFloatingBar({
  favorites,
  tool,
  setTool,
  accentColor,
  isDark = false,
}: {
  favorites: DrawingTool[];
  tool: DrawingTool;
  setTool: (t: DrawingTool) => void;
  accentColor: string;
  isDark?: boolean;
}) {
  if (favorites.length === 0) return null;
  return (
    <div
      aria-label="Favorite drawing tools"
      className={cn(
        'pointer-events-auto absolute bottom-8 left-2 z-20 flex items-center gap-1 rounded-xl border border-[color:var(--color-line)] px-1.5 py-1 shadow-lg backdrop-blur-md',
        isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
      )}
    >
      <Star className="mr-0.5 h-3 w-3 fill-amber-400 text-amber-400" />
      {favorites.map((id) => {
        const def = TOOL_DEFS.find((d) => d.id === id);
        if (!def) return null;
        const Icon = def.icon;
        const active = tool === def.id;
        return (
          <button
            key={def.id}
            type="button"
            title={def.label}
            aria-label={`Favorite ${def.label}`}
            onClick={() => setTool(active ? 'crosshair' : def.id)}
            style={active ? { backgroundColor: accentColor, color: '#fff' } : undefined}
            className="grid h-6 w-6 place-items-center rounded-md text-[color:var(--color-ink)] transition hover:bg-current/10"
          >
            <Icon className="h-3.5 w-3.5" />
          </button>
        );
      })}
    </div>
  );
});

export function DrawingPropertiesBar({
  drawing,
  onUpdate,
  onClone,
  onEditText,
  onExecuteRr,
  onDelete,
  isDark = false,
}: {
  drawing: ChartDrawing;
  onUpdate: (patch: DrawingStyle) => void;
  onClone: () => void;
  onEditText?: () => void;
  onExecuteRr?: () => void;
  onDelete: () => void;
  isDark?: boolean;
}) {
  const activeColor = drawing.color ?? '#38bdf8';
  const strokeWidth = drawing.strokeWidth ?? 1.5;
  const cornerRadius = drawing.cornerRadius ?? 2;

  return (
    <div
      aria-label="Selected drawing toolbar"
      className={cn(
        'pointer-events-auto absolute top-2 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 text-[11px] shadow-xl backdrop-blur-xl',
        isDark ? 'bg-slate-900/95 text-slate-100' : 'bg-white/95 text-slate-900'
      )}
    >
      <div className="flex items-center gap-1">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Color ${c}`}
            onClick={() => onUpdate({ color: c })}
            style={{ backgroundColor: c }}
            className={cn(
              'h-4 w-4 rounded-full border transition',
              activeColor === c ? 'scale-110 border-white ring-1 ring-white' : 'border-transparent opacity-80 hover:opacity-100'
            )}
          />
        ))}
      </div>

      <span className="h-4 w-px bg-[color:var(--color-line)]" />

      <div className="flex items-center gap-0.5">
        {[1, 2, 3].map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => onUpdate({ strokeWidth: w })}
            className={cn(
              'rounded px-1.5 py-0.5 font-mono text-[10px]',
              strokeWidth === w
                ? 'bg-[color:var(--color-accent-soft)] font-bold text-[color:var(--color-ink)]'
                : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
            )}
          >
            {w}px
          </button>
        ))}
      </div>

      {drawing.kind === 'box' ? (
        <>
          <span className="h-4 w-px bg-[color:var(--color-line)]" />
          <button
            type="button"
            onClick={() => onUpdate({ showMidline: !drawing.showMidline })}
            className={cn(
              'rounded-md border px-2 py-0.5 font-medium transition',
              drawing.showMidline
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-400'
                : 'border-[color:var(--color-line)] text-[color:var(--color-muted)]'
            )}
          >
            50% Line
          </button>
          <div className="flex items-center gap-0.5" title="Corner radius">
            {[0, 2, 6].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onUpdate({ cornerRadius: r })}
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[10px]',
                  cornerRadius === r
                    ? 'bg-[color:var(--color-accent-soft)] font-bold text-[color:var(--color-ink)]'
                    : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
                )}
              >
                R{r}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {(drawing.kind === 'text' || drawing.kind === 'callout') && onEditText ? (
        <>
          <span className="h-4 w-px bg-[color:var(--color-line)]" />
          <button
            type="button"
            onClick={onEditText}
            className="inline-flex items-center gap-1 rounded-md border border-[color:var(--color-line)] px-2 py-0.5 font-medium text-[color:var(--color-ink)] hover:bg-current/10"
          >
            <PenLine className="h-3 w-3" />
            Edit Text
          </button>
        </>
      ) : null}

      {(drawing.kind === 'long_rr' || drawing.kind === 'short_rr') && onExecuteRr ? (
        <>
          <span className="h-4 w-px bg-[color:var(--color-line)]" />
          <button
            type="button"
            onClick={onExecuteRr}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 font-semibold text-white hover:bg-emerald-600"
          >
            <Play className="h-3 w-3" />
            Execute Order
          </button>
        </>
      ) : null}

      <span className="h-4 w-px bg-[color:var(--color-line)]" />

      <button
        type="button"
        aria-label={drawing.locked ? 'Unlock drawing' : 'Lock drawing'}
        title={drawing.locked ? 'Unlock drawing' : 'Lock drawing'}
        onClick={() => onUpdate({ locked: !drawing.locked })}
        className={cn(
          'rounded-md p-1 transition hover:bg-current/10',
          drawing.locked ? 'text-amber-400' : 'text-[color:var(--color-muted)]'
        )}
      >
        {drawing.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </button>

      <button
        type="button"
        aria-label="Clone drawing"
        title="Clone drawing"
        onClick={onClone}
        className="rounded-md p-1 text-[color:var(--color-muted)] transition hover:bg-current/10 hover:text-[color:var(--color-ink)]"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        aria-label="Delete selected drawing"
        title="Delete drawing (Delete)"
        onClick={onDelete}
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold text-rose-500 hover:bg-rose-500/15"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Remove</span>
      </button>
    </div>
  );
}

export function DrawingSvgOverlay({
  projected,
  selectedId,
  tickSize,
  pointValue = 20,
  hideDrawings,
  snapDot,
  onStartHandleDrag,
}: {
  projected: ProjectedDrawing[];
  selectedId: string | null;
  tickSize: number;
  pointValue?: number;
  hideDrawings: boolean;
  snapDot?: { x: number; y: number } | null;
  onStartHandleDrag?: (id: string, target: DragHandleTarget, e: React.MouseEvent) => void;
}) {
  if (hideDrawings && !snapDot) return null;

  const uniqueColors = Array.from(new Set(projected.map((d) => d.color ?? '#38bdf8')));

  const renderHandle = (id: string, target: DragHandleTarget, cx: number, cy: number, color: string) => (
    <circle
      cx={cx}
      cy={cy}
      r={5}
      fill="#ffffff"
      stroke={color}
      strokeWidth={1.75}
      style={{ pointerEvents: 'auto', cursor: 'grab' }}
      onMouseDown={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onStartHandleDrag?.(id, target, e);
      }}
    />
  );

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-hidden"
    >
      <defs>
        {uniqueColors.map((c) => {
          const safeId = `htt-arrow-${c.replace('#', '')}`;
          return (
            <marker key={safeId} id={safeId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L0,6 L7,3 z" fill={c} />
            </marker>
          );
        })}
      </defs>

      {!hideDrawings &&
        projected.map((d) => {
          const isSelected = selectedId === d.id;
          const color = d.color ?? '#38bdf8';
          const sw = d.strokeWidth ?? 1.5;

          if (d.kind === 'hline') {
            return (
              <g key={d.id}>
                <line
                  x1={0}
                  y1={d.y1}
                  x2="100%"
                  y2={d.y1}
                  stroke={isSelected ? '#ffffff' : color}
                  strokeDasharray="5 4"
                  strokeWidth={isSelected ? sw + 1 : sw}
                />
                <rect x={8} y={d.y1 - 18} width={84} height={16} rx={4} fill={color} fillOpacity={0.9} />
                <text x={14} y={d.y1 - 7} fill="#0f172a" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  {d.price1.toFixed(2)}
                </text>
                {isSelected ? renderHandle(d.id, { type: 'move' }, 110, d.y1, color) : null}
              </g>
            );
          }

          if (d.kind === 'vline') {
            return (
              <g key={d.id}>
                <line
                  x1={d.x1}
                  y1={0}
                  x2={d.x1}
                  y2="100%"
                  stroke={isSelected ? '#ffffff' : d.color ?? '#a855f7'}
                  strokeDasharray="4 4"
                  strokeWidth={isSelected ? sw + 1 : sw}
                />
                {isSelected ? renderHandle(d.id, { type: 'move' }, d.x1, 40, d.color ?? '#a855f7') : null}
              </g>
            );
          }

          if (d.kind === 'text') {
            const text = d.label ?? 'Note';
            const boxW = Math.max(54, text.length * 6.8 + 18);
            return (
              <g key={d.id}>
                <rect
                  x={d.x1 - 4}
                  y={d.y1 - 16}
                  width={boxW}
                  height={22}
                  rx={5}
                  fill="rgba(15,23,42,0.9)"
                  stroke={isSelected ? '#ffffff' : color}
                  strokeWidth={sw}
                />
                <text x={d.x1 + 5} y={d.y1 - 1} fill="#f8fafc" fontSize="11" fontFamily="sans-serif">
                  {text}
                </text>
                {isSelected ? renderHandle(d.id, { type: 'a' }, d.x1 - 4, d.y1 - 16, color) : null}
              </g>
            );
          }

          if (d.kind === 'callout') {
            const text = d.label ?? 'Callout';
            const boxW = Math.max(76, text.length * 6.8 + 20);
            return (
              <g key={d.id}>
                <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={color} strokeWidth={sw} />
                <circle cx={d.x1} cy={d.y1} r={3.5} fill={color} />
                <rect
                  x={d.x2 - 6}
                  y={d.y2 - 16}
                  width={boxW}
                  height={24}
                  rx={6}
                  fill="rgba(15,23,42,0.92)"
                  stroke={isSelected ? '#ffffff' : color}
                  strokeWidth={sw}
                />
                <text x={d.x2 + 4} y={d.y2} fill="#f8fafc" fontSize="11" fontFamily="sans-serif">
                  {text}
                </text>
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : null}
              </g>
            );
          }

          if (d.kind === 'brush' && d.pts && d.pts.length >= 2) {
            const ptsStr = d.pts.map((p) => `${p.x},${p.y}`).join(' ');
            return (
              <polyline
                key={d.id}
                points={ptsStr}
                fill="none"
                stroke={isSelected ? '#ffffff' : color}
                strokeWidth={sw + 0.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }

          if (d.kind === 'abcd' && d.pts && d.pts.length >= 2) {
            const ptsStr = d.pts.map((p) => `${p.x},${p.y}`).join(' ');
            const labels = ['A', 'B', 'C', 'D'];
            const c = d.color ?? '#3b82f6';
            return (
              <g key={d.id}>
                <polyline points={ptsStr} fill="none" stroke={isSelected ? '#ffffff' : c} strokeWidth={sw} />
                {d.pts.map((p, idx) => (
                  <g key={idx}>
                    {isSelected ? (
                      renderHandle(d.id, { type: 'point', index: idx }, p.x, p.y, c)
                    ) : (
                      <circle cx={p.x} cy={p.y} r={4} fill={c} />
                    )}
                    <text x={p.x + 6} y={p.y - 6} fill="#60a5fa" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      {labels[idx] ?? ''}
                    </text>
                  </g>
                ))}
              </g>
            );
          }

          if (d.kind === 'trendline' || d.kind === 'ray' || d.kind === 'extended_line') {
            let lx1 = d.x1;
            let ly1 = d.y1;
            let lx2 = d.x2;
            let ly2 = d.y2;
            const dx = d.x2 - d.x1;
            const dy = d.y2 - d.y1;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
              const scale = 4000 / Math.max(1, Math.hypot(dx, dy));
              if (d.kind === 'ray') {
                lx2 = d.x1 + dx * scale;
                ly2 = d.y1 + dy * scale;
              } else if (d.kind === 'extended_line') {
                lx1 = d.x1 - dx * scale;
                ly1 = d.y1 - dy * scale;
                lx2 = d.x1 + dx * scale;
                ly2 = d.y1 + dy * scale;
              }
            }
            return (
              <g key={d.id}>
                <line x1={lx1} y1={ly1} x2={lx2} y2={ly2} stroke={isSelected ? '#ffffff' : color} strokeWidth={sw} />
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : (
                  <>
                    <circle cx={d.x1} cy={d.y1} r={3} fill={color} />
                    <circle cx={d.x2} cy={d.y2} r={3} fill={color} />
                  </>
                )}
              </g>
            );
          }

          if (d.kind === 'arrow') {
            const safeId = `htt-arrow-${color.replace('#', '')}`;
            return (
              <g key={d.id}>
                <line
                  x1={d.x1}
                  y1={d.y1}
                  x2={d.x2}
                  y2={d.y2}
                  stroke={isSelected ? '#ffffff' : color}
                  strokeWidth={sw}
                  markerEnd={`url(#${safeId})`}
                />
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : null}
              </g>
            );
          }

          if (d.kind === 'box') {
            const left = Math.min(d.x1, d.x2);
            const top = Math.min(d.y1, d.y2);
            const w = Math.max(4, Math.abs(d.x2 - d.x1));
            const h = Math.max(4, Math.abs(d.y2 - d.y1));
            const midY = top + h / 2;
            const rx = d.cornerRadius ?? 2;
            return (
              <g key={d.id}>
                <rect
                  x={left}
                  y={top}
                  width={w}
                  height={h}
                  fill={`${color}24`}
                  stroke={isSelected ? '#ffffff' : color}
                  strokeWidth={sw}
                  rx={rx}
                />
                {d.showMidline ? (
                  <line
                    x1={left}
                    y1={midY}
                    x2={left + w}
                    y2={midY}
                    stroke={color}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                ) : null}
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : null}
              </g>
            );
          }

          if (d.kind === 'fib') {
            const left = Math.min(d.x1, d.x2);
            const right = Math.max(d.x1, d.x2, left + 90);
            return (
              <g key={d.id}>
                <line
                  x1={d.x1}
                  y1={d.y1}
                  x2={d.x2}
                  y2={d.y2}
                  stroke="rgba(148,163,184,0.45)"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                {FIB_LEVELS.map((lvl) => {
                  const y = d.y1 + (d.y2 - d.y1) * lvl;
                  const priceVal = d.price1 + (d.price2 - d.price1) * lvl;
                  const highlight = lvl === 0.5 || lvl === 0.618;
                  return (
                    <g key={lvl}>
                      <line
                        x1={left}
                        y1={y}
                        x2={right}
                        y2={y}
                        stroke={highlight ? '#f59e0b' : color}
                        strokeWidth={highlight ? 1.5 : 1}
                      />
                      <text x={left + 4} y={y - 3} fill={highlight ? '#f59e0b' : '#94a3b8'} fontSize="10" fontFamily="monospace">
                        {lvl} ({priceVal.toFixed(2)})
                      </text>
                    </g>
                  );
                })}
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : null}
              </g>
            );
          }

          if (d.kind === 'long_rr' || d.kind === 'short_rr') {
            const isLong = d.kind === 'long_rr';
            const left = Math.min(d.x1, d.x2);
            const width = Math.max(110, Math.abs(d.x2 - d.x1));
            const entryY = d.y1;
            const tpY = d.y2;
            const defaultSlY = isLong
              ? entryY + Math.max(14, Math.abs(tpY - entryY) * 0.5)
              : entryY - Math.max(14, Math.abs(tpY - entryY) * 0.5);
            const slY = d.slY ?? defaultSlY;

            const rewardPts = Math.abs(d.price2 - d.price1);
            const riskPts =
              d.slPrice != null
                ? Math.abs(d.price1 - d.slPrice)
                : Math.max(tickSize, rewardPts * 0.5);
            const rr = riskPts > 0 ? rewardPts / riskPts : 0;
            const rewardUsd = rewardPts * pointValue;
            const riskUsd = riskPts * pointValue;

            const tpTop = Math.min(entryY, tpY);
            const tpH = Math.max(8, Math.abs(tpY - entryY));
            const slTop = Math.min(entryY, slY);
            const slH = Math.max(8, Math.abs(slY - entryY));

            return (
              <g key={d.id}>
                <rect x={left} y={tpTop} width={width} height={tpH} fill="rgba(16, 185, 129, 0.16)" stroke="#10b981" strokeWidth={1} />
                <rect x={left} y={slTop} width={width} height={slH} fill="rgba(244, 63, 94, 0.16)" stroke="#f43f5e" strokeWidth={1} />
                <line x1={left} y1={entryY} x2={left + width} y2={entryY} stroke="#94a3b8" strokeWidth={1.2} />
                <rect x={left + 4} y={entryY - 19} width={Math.min(width - 8, 220)} height={16} rx={4} fill="rgba(15,23,42,0.88)" />
                <text x={left + 9} y={entryY - 8} fill="#f8fafc" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  {isLong ? 'LONG' : 'SHORT'} · {rr.toFixed(2)}R (+${rewardUsd.toFixed(0)} / -${riskUsd.toFixed(0)})
                </text>
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, entryY, '#94a3b8')}
                    {renderHandle(d.id, { type: 'b' }, left + width, tpY, '#10b981')}
                    {renderHandle(d.id, { type: 'sl' }, left + width, slY, '#f43f5e')}
                  </>
                ) : null}
              </g>
            );
          }

          if (d.kind === 'measure' || d.kind === 'price_range') {
            const left = Math.min(d.x1, d.x2);
            const top = Math.min(d.y1, d.y2);
            const w = Math.max(8, Math.abs(d.x2 - d.x1));
            const h = Math.max(8, Math.abs(d.y2 - d.y1));
            const pts = d.price2 - d.price1;
            const ticks = Math.round(pts / tickSize);
            const pct = d.price1 !== 0 ? (pts / d.price1) * 100 : 0;
            const barsCount = Math.abs(d.logical2 - d.logical1);
            const labelText =
              d.kind === 'price_range'
                ? `${pts >= 0 ? '+' : ''}${pts.toFixed(2)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% · ${ticks}t)`
                : `${pts >= 0 ? '+' : ''}${pts.toFixed(2)} pts (${ticks}t · ${barsCount}b)`;
            return (
              <g key={d.id}>
                <rect
                  x={left}
                  y={top}
                  width={w}
                  height={h}
                  fill={pts >= 0 ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)'}
                  stroke={isSelected ? '#ffffff' : pts >= 0 ? '#10b981' : '#f43f5e'}
                  strokeDasharray="3 3"
                  strokeWidth={1.2}
                />
                <rect x={left} y={Math.max(4, top - 22)} width={Math.max(185, labelText.length * 6.5)} height={18} rx={4} fill="rgba(15,23,42,0.9)" />
                <text x={left + 6} y={Math.max(16, top - 9)} fill="#f8fafc" fontSize="10" fontFamily="monospace">
                  {labelText}
                </text>
                {isSelected ? (
                  <>
                    {renderHandle(d.id, { type: 'a' }, d.x1, d.y1, color)}
                    {renderHandle(d.id, { type: 'b' }, d.x2, d.y2, color)}
                  </>
                ) : null}
              </g>
            );
          }

          return null;
        })}

      {snapDot ? (
        <circle
          cx={snapDot.x}
          cy={snapDot.y}
          r={4.5}
          fill="#38bdf8"
          stroke="#ffffff"
          strokeWidth={1.5}
        />
      ) : null}
    </svg>
  );
}
