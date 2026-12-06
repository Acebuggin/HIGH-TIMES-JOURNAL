'use client';

import * as React from 'react';
import {
  ArrowUpRight,
  Crosshair,
  Minus,
  Percent,
  Ruler,
  Scissors,
  Square,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type DrawingTool =
  | 'crosshair'
  | 'cut'
  | 'trendline'
  | 'hline'
  | 'box'
  | 'arrow'
  | 'fib'
  | 'long_rr'
  | 'short_rr'
  | 'measure';

export interface ChartAnchor {
  logical: number;
  price: number;
}

export type ChartDrawing =
  | { id: string; kind: 'hline'; price: number }
  | { id: string; kind: 'trendline'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'box'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'arrow'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'fib'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'long_rr'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'short_rr'; a: ChartAnchor; b: ChartAnchor }
  | { id: string; kind: 'measure'; a: ChartAnchor; b: ChartAnchor };

export interface ProjectedDrawing {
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
}

export const TOOL_DEFS: {
  id: DrawingTool;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'crosshair', label: 'Crosshair', hint: 'Default cursor (right-click chart to trade)', icon: Crosshair },
  { id: 'trendline', label: 'Trendline', hint: 'Click 2 points to draw a trendline', icon: TrendingUp },
  { id: 'hline', label: 'Horizontal Line', hint: 'Click chart to place support/resistance', icon: Minus },
  { id: 'box', label: 'Zone / Box', hint: 'Click 2 corners to draw FVG / Order Block', icon: Square },
  { id: 'arrow', label: 'Arrow', hint: 'Click 2 points to draw directional arrow', icon: ArrowUpRight },
  { id: 'fib', label: 'Fib Retracement', hint: 'Click swing high & low for 0.382 / 0.5 / 0.618 / 0.786', icon: Percent },
  { id: 'long_rr', label: 'Long Position RR', hint: 'Click entry then target to measure Long R:R', icon: TrendingUp },
  { id: 'short_rr', label: 'Short Position RR', hint: 'Click entry then target to measure Short R:R', icon: TrendingDown },
  { id: 'measure', label: 'Measure Ruler', hint: 'Click 2 points to measure points, ticks & bars', icon: Ruler },
  { id: 'cut', label: 'Replay Cut', hint: 'Click any candle to jump replay to that bar', icon: Scissors },
];

const FIB_LEVELS = [0, 0.382, 0.5, 0.618, 0.786, 1];

export function DrawingToolRail({
  tool,
  setTool,
  favorites,
  toggleFavorite,
  onUndo,
  onClear,
  hasDrawings,
  accentColor,
}: {
  tool: DrawingTool;
  setTool: (t: DrawingTool) => void;
  favorites: DrawingTool[];
  toggleFavorite: (t: DrawingTool) => void;
  onUndo: () => void;
  onClear: () => void;
  hasDrawings: boolean;
  accentColor: string;
}) {
  return (
    <div className="mr-2 flex w-10 shrink-0 flex-col items-center gap-1 border-r border-current/10 pr-2 pt-2">
      {TOOL_DEFS.map((t) => {
        const Icon = t.icon;
        const active = tool === t.id;
        const starred = favorites.includes(t.id);
        return (
          <div key={t.id} className="group relative">
            <button
              type="button"
              title={`${t.label} — ${t.hint}`}
              aria-label={t.label}
              onClick={() => setTool(active && t.id !== 'crosshair' ? 'crosshair' : t.id)}
              style={active ? { backgroundColor: accentColor, color: '#fff' } : undefined}
              className={cn(
                'grid h-8 w-8 place-items-center rounded-lg border border-current/10 transition hover:bg-current/10',
                t.id === 'short_rr' && !active && 'text-rose-400',
                t.id === 'long_rr' && !active && 'text-emerald-400'
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
            {t.id !== 'crosshair' ? (
              <button
                type="button"
                title={starred ? `Unstar ${t.label}` : `Star ${t.label} to favorites bar`}
                aria-label={`Star ${t.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(t.id);
                }}
                className={cn(
                  'absolute -top-1 -right-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-[color:var(--color-surface-elevated)] shadow-xs transition',
                  starred ? 'opacity-100 text-amber-400' : 'opacity-0 text-[color:var(--color-muted)] group-hover:opacity-100'
                )}
              >
                <Star className={cn('h-2.5 w-2.5', starred && 'fill-amber-400')} />
              </button>
            ) : null}
          </div>
        );
      })}

      <div className="my-1 w-6 border-t border-current/10" />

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

export function DrawingSvgOverlay({
  projected,
  tickSize,
}: {
  projected: ProjectedDrawing[];
  tickSize: number;
}) {
  if (projected.length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-hidden"
    >
      <defs>
        <marker
          id="htt-arrow-head"
          markerWidth="8"
          markerHeight="8"
          refX="6"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
        </marker>
      </defs>

      {projected.map((d) => {
        if (d.kind === 'trendline') {
          return (
            <g key={d.id}>
              <line
                x1={d.x1}
                y1={d.y1}
                x2={d.x2}
                y2={d.y2}
                stroke="#38bdf8"
                strokeWidth={2}
              />
              <circle cx={d.x1} cy={d.y1} r={3} fill="#38bdf8" />
              <circle cx={d.x2} cy={d.y2} r={3} fill="#38bdf8" />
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
              stroke="#38bdf8"
              strokeWidth={2}
              markerEnd="url(#htt-arrow-head)"
            />
          );
        }

        if (d.kind === 'box') {
          const left = Math.min(d.x1, d.x2);
          const top = Math.min(d.y1, d.y2);
          const w = Math.max(4, Math.abs(d.x2 - d.x1));
          const h = Math.max(4, Math.abs(d.y2 - d.y1));
          return (
            <rect
              key={d.id}
              x={left}
              y={top}
              width={w}
              height={h}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth={1.5}
              rx={3}
            />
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
                      stroke={highlight ? '#f59e0b' : 'rgba(56, 189, 248, 0.65)'}
                      strokeWidth={highlight ? 1.5 : 1}
                    />
                    <text
                      x={left + 4}
                      y={y - 3}
                      fill={highlight ? '#f59e0b' : '#94a3b8'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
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
          const rrText = rewardPts > 0 ? '2.00R' : '1.00R';
          return (
            <g key={d.id}>
              <rect
                x={left}
                y={tpTop}
                width={width}
                height={tpHeight}
                fill="rgba(16, 185, 129, 0.18)"
                stroke="#10b981"
                strokeWidth={1}
              />
              <rect
                x={left}
                y={slTop}
                width={width}
                height={slHeight}
                fill="rgba(244, 63, 94, 0.18)"
                stroke="#f43f5e"
                strokeWidth={1}
              />
              <text
                x={left + 6}
                y={d.y1 - 4}
                fill="#e2e8f0"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {isLong ? 'LONG' : 'SHORT'} · {rrText} ({rewardPts.toFixed(2)} pts)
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
              <rect
                x={left}
                y={Math.max(4, top - 22)}
                width={176}
                height={18}
                rx={4}
                fill="rgba(15,23,42,0.88)"
              />
              <text
                x={left + 6}
                y={Math.max(16, top - 9)}
                fill="#f8fafc"
                fontSize="10"
                fontFamily="monospace"
              >
                {pts >= 0 ? '+' : ''}
                {pts.toFixed(2)} pts ({ticks}t · {barsCount}b)
              </text>
            </g>
          );
        }

        return null;
      })}
    </svg>
  );
}
