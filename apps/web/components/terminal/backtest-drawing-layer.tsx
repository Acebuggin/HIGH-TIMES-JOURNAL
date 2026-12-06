'use client';

import * as React from 'react';
import {
  ArrowUpRight,
  Crosshair,
  Eye,
  EyeOff,
  Magnet,
  Minus,
  Percent,
  Ruler,
  Scissors,
  Square,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  Type,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type DrawingTool =
  | 'crosshair'
  | 'cut'
  | 'trendline'
  | 'hline'
  | 'vline'
  | 'box'
  | 'arrow'
  | 'fib'
  | 'abcd'
  | 'long_rr'
  | 'short_rr'
  | 'measure'
  | 'text';

export interface ChartAnchor {
  logical: number;
  price: number;
}

export interface DrawingStyle {
  color?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  showMidline?: boolean;
}

export type ChartDrawing =
  | ({ id: string; kind: 'hline'; price: number } & DrawingStyle)
  | ({ id: string; kind: 'vline'; logical: number } & DrawingStyle)
  | ({ id: string; kind: 'text'; a: ChartAnchor; label: string } & DrawingStyle)
  | ({ id: string; kind: 'trendline'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'box'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'arrow'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'fib'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'long_rr'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'short_rr'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'measure'; a: ChartAnchor; b: ChartAnchor } & DrawingStyle)
  | ({ id: string; kind: 'abcd'; points: ChartAnchor[] } & DrawingStyle);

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
  { id: 'crosshair', group: 'cursor', label: 'Crosshair', hint: 'Click any drawing to edit/delete, or right-click chart to trade', icon: Crosshair },
  { id: 'trendline', group: 'lines', label: 'Trendline', hint: 'Click 2 points to draw trendline', icon: TrendingUp },
  { id: 'hline', group: 'lines', label: 'Horizontal Line', hint: 'Click chart for S/R level', icon: Minus },
  { id: 'vline', group: 'lines', label: 'Vertical Line', hint: 'Click bar to mark session time', icon: Minus },
  { id: 'fib', group: 'fib', label: 'Fib Retracement', hint: 'Click swing high & low for 0.382 / 0.5 / 0.618 / 0.786', icon: Percent },
  { id: 'abcd', group: 'fib', label: 'ABCD Pattern', hint: 'Click 4 swing points (A, B, C, D)', icon: TrendingUp },
  { id: 'long_rr', group: 'projection', label: 'Long Position RR', hint: 'Click entry then target for Long R:R', icon: TrendingUp },
  { id: 'short_rr', group: 'projection', label: 'Short Position RR', hint: 'Click entry then target for Short R:R', icon: TrendingDown },
  { id: 'measure', group: 'projection', label: 'Measure Ruler', hint: 'Click 2 points to measure points, ticks & bars', icon: Ruler },
  { id: 'box', group: 'shapes', label: 'Zone / Box', hint: 'Click 2 corners for FVG / Order Block', icon: Square },
  { id: 'arrow', group: 'shapes', label: 'Arrow', hint: 'Click 2 points for directional arrow', icon: ArrowUpRight },
  { id: 'text', group: 'annotate', label: 'Text Note', hint: 'Click chart to drop an annotation', icon: Type },
  { id: 'cut', group: 'cursor', label: 'Replay Cut', hint: 'Click any candle to jump replay there', icon: Scissors },
];

const GROUPS: { id: 'lines' | 'fib' | 'projection' | 'shapes' | 'annotate'; label: string }[] = [
  { id: 'lines', label: 'Lines' },
  { id: 'fib', label: 'Fib & Patterns' },
  { id: 'projection', label: 'Long / Short & Measure' },
  { id: 'shapes', label: 'Boxes & Arrows' },
  { id: 'annotate', label: 'Text & Notes' },
];

const FIB_LEVELS = [0, 0.382, 0.5, 0.618, 0.786, 1];
const SWATCHES = ['#38bdf8', '#10b981', '#f43f5e', '#f59e0b', '#a855f7', '#94a3b8'];

export function DrawingToolRail({
  tool,
  setTool,
  favorites,
  toggleFavorite,
  magnet,
  setMagnet,
  hideDrawings,
  setHideDrawings,
  onUndo,
  onClear,
  hasDrawings,
  accentColor,
}: {
  tool: DrawingTool;
  setTool: (t: DrawingTool) => void;
  favorites: DrawingTool[];
  toggleFavorite: (t: DrawingTool) => void;
  magnet: boolean;
  setMagnet: (v: boolean) => void;
  hideDrawings: boolean;
  setHideDrawings: (v: boolean) => void;
  onUndo: () => void;
  onClear: () => void;
  hasDrawings: boolean;
  accentColor: string;
}) {
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);
  const railRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!openGroup) return;
    const onDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [openGroup]);

  return (
    <div
      ref={railRef}
      className="relative z-30 mr-2 flex w-10 shrink-0 flex-col items-center gap-1.5 border-r border-current/10 pr-2 pt-2"
    >
      <button
        type="button"
        title="Crosshair (click any drawing to edit or delete)"
        aria-label="Crosshair"
        onClick={() => {
          setTool('crosshair');
          setOpenGroup(null);
        }}
        style={tool === 'crosshair' ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Crosshair className="h-4 w-4" />
      </button>

      {GROUPS.map((g) => {
        const items = TOOL_DEFS.filter((d) => d.group === g.id);
        const activeInGroup = items.find((d) => d.id === tool) ?? items[0]!;
        const Icon = activeInGroup.icon;
        const isGroupActive = items.some((d) => d.id === tool);
        const isOpen = openGroup === g.id;

        return (
          <div key={g.id} className="relative">
            <button
              type="button"
              title={`${g.label}: ${activeInGroup.label} (click corner for more)`}
              aria-label={activeInGroup.label}
              onClick={() => setTool(activeInGroup.id)}
              style={isGroupActive ? { backgroundColor: accentColor, color: '#fff' } : undefined}
              className="relative grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
            >
              <Icon className="h-4 w-4" />
              <span
                role="button"
                tabIndex={-1}
                title={`Open ${g.label} menu`}
                aria-label={`Open ${g.label} menu`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenGroup(isOpen ? null : g.id);
                }}
                className="absolute right-0.5 bottom-0.5 h-0 w-0 border-b-[6px] border-l-[6px] border-b-current border-l-transparent opacity-55 hover:opacity-100"
              />
            </button>

            {isOpen ? (
              <div className="sl-popover absolute top-0 left-11 z-50 w-56 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)] p-1.5 shadow-2xl backdrop-blur-xl">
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
                            : 'text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-line-soft)]'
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
                            starred ? 'text-amber-400' : 'text-[color:var(--color-muted-dim)] hover:text-amber-400'
                          )}
                        >
                          <Star className={cn('h-3.5 w-3.5', starred && 'fill-amber-400')} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}

      <button
        type="button"
        title="Replay Cut — Click any candle to jump replay there"
        aria-label="Replay Cut"
        onClick={() => setTool(tool === 'cut' ? 'crosshair' : 'cut')}
        style={tool === 'cut' ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Scissors className="h-4 w-4" />
      </button>

      <div className="my-0.5 w-6 border-t border-current/10" />

      <button
        type="button"
        title={magnet ? 'Magnet ON (Snaps to OHLC)' : 'Magnet OFF (or hold Ctrl)'}
        aria-label="Toggle Magnet Snap"
        onClick={() => setMagnet(!magnet)}
        style={magnet ? { backgroundColor: accentColor, color: '#fff' } : undefined}
        className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10"
      >
        <Magnet className="h-4 w-4" />
      </button>

      <button
        type="button"
        title={hideDrawings ? 'Show all drawings' : 'Hide all drawings'}
        aria-label="Toggle Hide Drawings"
        onClick={() => setHideDrawings(!hideDrawings)}
        className={cn(
          'grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10',
          hideDrawings && 'bg-amber-500/20 text-amber-400'
        )}
      >
        {hideDrawings ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>

      <button
        type="button"
        title="Undo last drawing"
        aria-label="Undo drawing"
        disabled={!hasDrawings}
        onClick={onUndo}
        className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 hover:bg-current/10 disabled:opacity-35"
      >
        <Undo2 className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="Clear all drawings"
        aria-label="Clear drawings"
        disabled={!hasDrawings}
        onClick={onClear}
        className="grid h-8 w-8 place-items-center rounded-lg border border-current/10 text-rose-500 hover:bg-rose-500/10 disabled:opacity-35"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

export function FavoritesFloatingBar({
  favorites,
  tool,
  setTool,
  accentColor,
}: {
  favorites: DrawingTool[];
  tool: DrawingTool;
  setTool: (t: DrawingTool) => void;
  accentColor: string;
}) {
  if (favorites.length === 0) return null;
  return (
    <div
      aria-label="Favorite drawing tools"
      className="pointer-events-auto absolute top-2 left-2 z-20 flex items-center gap-1 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)]/90 px-1.5 py-1 shadow-lg backdrop-blur-md"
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
}

export function DrawingPropertiesBar({
  drawing,
  onUpdate,
  onDelete,
}: {
  drawing: ChartDrawing;
  onUpdate: (patch: DrawingStyle) => void;
  onDelete: () => void;
}) {
  const activeColor = drawing.color ?? '#38bdf8';
  const strokeWidth = drawing.strokeWidth ?? 1.5;
  const cornerRadius = drawing.cornerRadius ?? 2;

  return (
    <div
      aria-label="Selected drawing toolbar"
      className="pointer-events-auto absolute top-2 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)]/95 px-2.5 py-1.5 text-[11px] shadow-xl backdrop-blur-xl"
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

      <span className="h-4 w-px bg-[color:var(--color-line)]" />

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
  hideDrawings,
  snapDot,
}: {
  projected: ProjectedDrawing[];
  selectedId: string | null;
  tickSize: number;
  hideDrawings: boolean;
  snapDot?: { x: number; y: number } | null;
}) {
  if (hideDrawings && !snapDot) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-hidden"
    >
      <defs>
        <marker id="htt-arrow-head" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
        </marker>
      </defs>

      {!hideDrawings &&
        projected.map((d) => {
          const isSelected = selectedId === d.id;
          const color = d.color ?? '#38bdf8';
          const sw = d.strokeWidth ?? 1.5;

          if (d.kind === 'vline') {
            return (
              <line
                key={d.id}
                x1={d.x1}
                y1={0}
                x2={d.x1}
                y2="100%"
                stroke={d.color ?? '#a855f7'}
                strokeDasharray="4 4"
                strokeWidth={sw}
              />
            );
          }

          if (d.kind === 'text') {
            return (
              <g key={d.id}>
                <rect
                  x={d.x1 - 4}
                  y={d.y1 - 16}
                  width={(d.label?.length ?? 6) * 7 + 16}
                  height={20}
                  rx={5}
                  fill="rgba(15,23,42,0.88)"
                  stroke={isSelected ? '#ffffff' : color}
                  strokeWidth={sw}
                />
                <text x={d.x1 + 4} y={d.y1 - 2} fill="#f8fafc" fontSize="11" fontFamily="sans-serif">
                  {d.label ?? 'Note'}
                </text>
              </g>
            );
          }

          if (d.kind === 'abcd' && d.pts && d.pts.length >= 2) {
            const ptsStr = d.pts.map((p) => `${p.x},${p.y}`).join(' ');
            const labels = ['A', 'B', 'C', 'D'];
            return (
              <g key={d.id}>
                <polyline points={ptsStr} fill="none" stroke={d.color ?? '#3b82f6'} strokeWidth={sw} />
                {d.pts.map((p, idx) => (
                  <g key={idx}>
                    <circle cx={p.x} cy={p.y} r={isSelected ? 5 : 4} fill={d.color ?? '#3b82f6'} stroke={isSelected ? '#fff' : 'none'} />
                    <text x={p.x + 6} y={p.y - 6} fill="#60a5fa" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      {labels[idx] ?? ''}
                    </text>
                  </g>
                ))}
              </g>
            );
          }

          if (d.kind === 'trendline') {
            return (
              <g key={d.id}>
                <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={color} strokeWidth={sw} />
                <circle cx={d.x1} cy={d.y1} r={isSelected ? 5 : 3} fill={isSelected ? '#fff' : color} stroke={color} strokeWidth={1.5} />
                <circle cx={d.x2} cy={d.y2} r={isSelected ? 5 : 3} fill={isSelected ? '#fff' : color} stroke={color} strokeWidth={1.5} />
              </g>
            );
          }

          if (d.kind === 'arrow') {
            return (
              <line
                key={d.id}
                x1={d.x1}
                y1={d.y1}
                x2={d.x2}
                y2={d.y2}
                stroke={color}
                strokeWidth={sw}
                markerEnd="url(#htt-arrow-head)"
              />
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
                    <circle cx={left} cy={top} r={4} fill="#fff" stroke={color} strokeWidth={1.5} />
                    <circle cx={left + w} cy={top} r={4} fill="#fff" stroke={color} strokeWidth={1.5} />
                    <circle cx={left} cy={top + h} r={4} fill="#fff" stroke={color} strokeWidth={1.5} />
                    <circle cx={left + w} cy={top + h} r={4} fill="#fff" stroke={color} strokeWidth={1.5} />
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
              </g>
            );
          }

          if (d.kind === 'long_rr' || d.kind === 'short_rr') {
            const left = Math.min(d.x1, d.x2);
            const width = Math.max(85, Math.abs(d.x2 - d.x1));
            const tpHeight = Math.max(12, Math.abs(d.y2 - d.y1));
            const slHeight = Math.max(10, Math.round(tpHeight * 0.5));
            const isLong = d.kind === 'long_rr';
            const tpTop = isLong ? d.y1 - tpHeight : d.y1;
            const slTop = isLong ? d.y1 : d.y1 - slHeight;
            const rewardPts = Math.abs(d.price2 - d.price1);
            return (
              <g key={d.id}>
                <rect x={left} y={tpTop} width={width} height={tpHeight} fill="rgba(16, 185, 129, 0.18)" stroke="#10b981" strokeWidth={1} />
                <rect x={left} y={slTop} width={width} height={slHeight} fill="rgba(244, 63, 94, 0.18)" stroke="#f43f5e" strokeWidth={1} />
                <text x={left + 6} y={d.y1 - 4} fill="#e2e8f0" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  {isLong ? 'LONG' : 'SHORT'} · 2.00R ({rewardPts.toFixed(2)} pts)
                </text>
              </g>
            );
          }

          if (d.kind === 'measure') {
            const left = Math.min(d.x1, d.x2);
            const top = Math.min(d.y1, d.y2);
            const w = Math.max(4, Math.abs(d.x2 - d.x1));
            const h = Math.max(4, Math.abs(d.y2 - d.y1));
            const pts = d.price2 - d.price1;
            const ticks = Math.round(pts / tickSize);
            const barsCount = Math.abs(d.logical2 - d.logical1);
            return (
              <g key={d.id}>
                <rect
                  x={left}
                  y={top}
                  width={w}
                  height={h}
                  fill={pts >= 0 ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)'}
                  stroke={pts >= 0 ? '#10b981' : '#f43f5e'}
                  strokeDasharray="3 3"
                  strokeWidth={1.2}
                />
                <rect x={left} y={Math.max(4, top - 22)} width={176} height={18} rx={4} fill="rgba(15,23,42,0.88)" />
                <text x={left + 6} y={Math.max(16, top - 9)} fill="#f8fafc" fontSize="10" fontFamily="monospace">
                  {pts >= 0 ? '+' : ''}
                  {pts.toFixed(2)} pts ({ticks}t · {barsCount}b)
                </text>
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
