'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  SlidersHorizontal,
  ChevronDown,
  RotateCcw,
  Sparkles,
  Sun,
  Moon,
  Check,
  Pencil,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SpatialConcept } from './spatial-artwork';
import { ElasticSwitch } from '@/components/spatial/uiverse';

export interface SpatialPersonalization {
  presetId: string;
  dark: boolean;
  concept: SpatialConcept;
  backdropTint: string | null;
  accentColor: string;
  blurPx: number;
  glassOpacityPct: number;
  cornerRadiusPx: number;
  showDockLabels: boolean;
}

export interface SpatialPreset {
  id: string;
  name: string;
  swatch: string;
  config: Omit<SpatialPersonalization, 'presetId'>;
}

export const DEFAULT_PERSONALIZATION: SpatialPersonalization = {
  presetId: 'silver-glacier',
  dark: false,
  concept: 'silver-spatial',
  backdropTint: null,
  accentColor: '#10b981',
  blurPx: 24,
  glassOpacityPct: 74,
  cornerRadiusPx: 14,
  showDockLabels: false,
};

export const SPATIAL_PRESETS: SpatialPreset[] = [
  {
    id: 'silver-glacier',
    name: 'Silver Glacier',
    swatch: 'linear-gradient(135deg, #d7dde7 0%, #f8fafc 100%)',
    config: {
      dark: false,
      concept: 'silver-spatial',
      backdropTint: null,
      accentColor: '#10b981',
      blurPx: 24,
      glassOpacityPct: 74,
      cornerRadiusPx: 14,
      showDockLabels: false,
    },
  },
  {
    id: 'midnight-glass',
    name: 'Midnight Glass',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
    config: {
      dark: true,
      concept: 'silver-spatial',
      backdropTint: '#1e3a5f',
      accentColor: '#38bdf8',
      blurPx: 24,
      glassOpacityPct: 72,
      cornerRadiusPx: 14,
      showDockLabels: false,
    },
  },
  {
    id: 'crystal-frost',
    name: 'Crystal Frost',
    swatch: 'linear-gradient(135deg, #e0f2fe 0%, #ffffff 100%)',
    config: {
      dark: false,
      concept: 'crystal',
      backdropTint: '#bae6fd',
      accentColor: '#2563eb',
      blurPx: 28,
      glassOpacityPct: 68,
      cornerRadiusPx: 18,
      showDockLabels: false,
    },
  },
  {
    id: 'titanium-pro',
    name: 'Titanium Pro',
    swatch: 'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)',
    config: {
      dark: true,
      concept: 'titanium',
      backdropTint: '#27272a',
      accentColor: '#f59e0b',
      blurPx: 20,
      glassOpacityPct: 78,
      cornerRadiusPx: 12,
      showDockLabels: true,
    },
  },
  {
    id: 'nordic-mist',
    name: 'Nordic Mist',
    swatch: 'linear-gradient(135deg, #cbd5ce 0%, #ecfdf5 100%)',
    config: {
      dark: false,
      concept: 'silver-spatial',
      backdropTint: '#a7f3d0',
      accentColor: '#059669',
      blurPx: 26,
      glassOpacityPct: 72,
      cornerRadiusPx: 16,
      showDockLabels: false,
    },
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    swatch: 'linear-gradient(135deg, #09090b 0%, #451a03 100%)',
    config: {
      dark: true,
      concept: 'titanium',
      backdropTint: '#78350f',
      accentColor: '#eab308',
      blurPx: 22,
      glassOpacityPct: 80,
      cornerRadiusPx: 12,
      showDockLabels: false,
    },
  },
];

const BACKDROP_TINTS: { label: string; value: string | null }[] = [
  { label: 'Neutral', value: null },
  { label: 'Ice Blue', value: '#93c5fd' },
  { label: 'Sage', value: '#86efac' },
  { label: 'Rose Quartz', value: '#fda4af' },
  { label: 'Champagne', value: '#fcd34d' },
  { label: 'Slate Violet', value: '#a5b4fc' },
];

const ACCENT_SWATCHES: { label: string; value: string }[] = [
  { label: 'Emerald', value: '#10b981' },
  { label: 'Sapphire', value: '#2563eb' },
  { label: 'Sky', value: '#0ea5e9' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#f43f5e' },
  { label: 'Violet', value: '#8b5cf6' },
];

const CONCEPT_LABELS: { id: SpatialConcept; label: string }[] = [
  { id: 'silver-spatial', label: 'Silver' },
  { id: 'crystal', label: 'Crystal' },
  { id: 'titanium', label: 'Titanium' },
];

export interface SpatialCustomizeMenuProps {
  value: SpatialPersonalization;
  onChange: (next: SpatialPersonalization) => void;
  onResetAll: () => void;
  showEditLayout?: boolean;
  isEditingLayout?: boolean;
  onToggleEditLayout?: () => void;
}

export function SpatialCustomizeMenu({
  value,
  onChange,
  onResetAll,
  showEditLayout = false,
  isEditingLayout = false,
  onToggleEditLayout,
}: SpatialCustomizeMenuProps) {
  const [open, setOpen] = React.useState(false);
  const rawReducedMotion = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);
  const reduceMotion = mounted && Boolean(rawReducedMotion);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = React.useState<{ top: number; right: number }>({ top: 48, right: 12 });

  React.useEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const el = containerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const top = Math.min(window.innerHeight - 120, Math.max(12, r.bottom + 8));
      const right = Math.max(12, window.innerWidth - r.right);
      setMenuPos({ top, right });
    };
    updatePos();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePos);
    };
  }, [open]);

  const activePreset = SPATIAL_PRESETS.find((p) => p.id === value.presetId);
  const displayLabel = activePreset ? activePreset.name : 'Custom';

  const updateCustom = (patch: Partial<SpatialPersonalization>) => {
    onChange({
      ...value,
      ...patch,
      presetId: 'custom',
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Customize workspace theme, colors, and layout"
        className={cn(
          'flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition',
          open
            ? 'border-current/30 bg-current/12'
            : 'border-current/12 bg-current/[0.04] hover:bg-current/10',
        )}
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full border border-current/25 shadow-xs"
          style={{ backgroundColor: value.accentColor }}
        />
        <SlidersHorizontal className="h-3 w-3 opacity-75" />
        <span className="hidden sm:inline">{displayLabel}</span>
        <ChevronDown
          className={cn(
            'h-3 w-3 opacity-65 transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  ref={menuRef}
                  role="dialog"
                  aria-label="Customize Studio"
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                  style={{
                    top: menuPos.top,
                    right: menuPos.right,
                    transformOrigin: 'top right',
                    backgroundColor: value.dark ? '#0f172a' : '#ffffff',
                    color: value.dark ? '#f8fafc' : '#0f172a',
                    borderColor: value.dark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.14)',
                  }}
                  className="sl-popover fixed z-[300] w-[min(344px,calc(100vw-24px))] max-h-[calc(100vh-80px)] overflow-y-auto rounded-2xl border p-3.5 shadow-2xl"
                >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-current/10 pb-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 opacity-75" />
                <span className="text-[12px] font-semibold tracking-tight">
                  Personalize Studio
                </span>
              </div>
              <button
                type="button"
                onClick={onResetAll}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium opacity-65 transition hover:bg-current/10 hover:opacity-100"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Reset All
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-3.5">
              {/* 1. Curated Presets */}
              <div>
                <div className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                  Theme Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {SPATIAL_PRESETS.map((preset) => {
                    const active = value.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            presetId: preset.id,
                            ...preset.config,
                          })
                        }
                        className={cn(
                          'flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-[11px] font-medium transition',
                          active
                            ? 'border-current/35 bg-current/10 shadow-xs'
                            : 'border-current/10 bg-current/[0.02] hover:bg-current/[0.06]',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 rounded-full border border-current/20"
                          style={{ background: preset.swatch }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Base Mode & Glass Material */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                    Mode
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-current/10 bg-current/[0.04] p-0.5">
                    <button
                      type="button"
                      onClick={() => updateCustom({ dark: false })}
                      className={cn(
                        'flex items-center justify-center gap-1 rounded-md py-1 text-[10.5px] font-medium transition',
                        !value.dark ? 'bg-current/12 opacity-100' : 'opacity-60 hover:opacity-90',
                      )}
                    >
                      <Sun className="h-3 w-3" />
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCustom({ dark: true })}
                      className={cn(
                        'flex items-center justify-center gap-1 rounded-md py-1 text-[10.5px] font-medium transition',
                        value.dark ? 'bg-current/12 opacity-100' : 'opacity-60 hover:opacity-90',
                      )}
                    >
                      <Moon className="h-3 w-3" />
                      Dark
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                    Material
                  </div>
                  <div className="grid grid-cols-3 gap-0.5 rounded-lg border border-current/10 bg-current/[0.04] p-0.5">
                    {CONCEPT_LABELS.map((c) => {
                      const active = value.concept === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateCustom({ concept: c.id })}
                          className={cn(
                            'rounded-md py-1 text-[10px] font-medium transition',
                            active ? 'bg-current/12 opacity-100' : 'opacity-60 hover:opacity-90',
                          )}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Backdrop Tint + Custom Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                    Backdrop Tint
                  </span>
                  <span className="font-mono text-[10px] opacity-60">
                    {value.backdropTint ?? 'Neutral'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BACKDROP_TINTS.map((tint) => {
                    const active = value.backdropTint === tint.value;
                    return (
                      <button
                        key={tint.label}
                        type="button"
                        title={tint.label}
                        aria-label={`Backdrop tint ${tint.label}`}
                        onClick={() => updateCustom({ backdropTint: tint.value })}
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full border transition',
                          active
                            ? 'scale-110 border-current ring-2 ring-current/25'
                            : 'border-current/20 hover:scale-105',
                        )}
                        style={{
                          background: tint.value ?? 'linear-gradient(135deg, #cbd5e1, #f8fafc)',
                        }}
                      >
                        {active ? <Check className="h-3 w-3 text-slate-900" /> : null}
                      </button>
                    );
                  })}
                  <label
                    title="Custom backdrop color"
                    className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-current/35 text-[10px] font-bold hover:border-current"
                  >
                    +
                    <input
                      type="color"
                      aria-label="Custom backdrop color picker"
                      value={value.backdropTint ?? '#94a3b8'}
                      onChange={(e) => updateCustom({ backdropTint: e.target.value })}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>

              {/* 4. Accent Color + Custom Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-semibold tracking-[0.08em] uppercase opacity-55">
                    Accent Color
                  </span>
                  <span className="font-mono text-[10px] opacity-60">{value.accentColor}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {ACCENT_SWATCHES.map((sw) => {
                    const active = value.accentColor.toLowerCase() === sw.value.toLowerCase();
                    return (
                      <button
                        key={sw.value}
                        type="button"
                        title={sw.label}
                        aria-label={`Accent ${sw.label}`}
                        onClick={() => updateCustom({ accentColor: sw.value })}
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full border transition',
                          active
                            ? 'scale-110 border-white ring-2 ring-current/30'
                            : 'border-black/15 hover:scale-105',
                        )}
                        style={{ backgroundColor: sw.value }}
                      >
                        {active ? <Check className="h-3 w-3 text-white" /> : null}
                      </button>
                    );
                  })}
                  <label
                    title="Custom accent color"
                    className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-current/35 text-[10px] font-bold hover:border-current"
                  >
                    +
                    <input
                      type="color"
                      aria-label="Custom accent color picker"
                      value={value.accentColor}
                      onChange={(e) => updateCustom({ accentColor: e.target.value })}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>

              {/* 5. Glass & Geometry Sliders */}
              <div className="space-y-2 rounded-xl border border-current/10 bg-current/[0.03] p-2.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="font-medium opacity-75">Glass Blur</span>
                  <span className="font-mono tabular-nums opacity-70">{value.blurPx}px</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={36}
                  step={2}
                  aria-label="Glass Blur"
                  value={value.blurPx}
                  onChange={(e) => updateCustom({ blurPx: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-current"
                />

                <div className="flex items-center justify-between pt-1 text-[10.5px]">
                  <span className="font-medium opacity-75">Glass Opacity</span>
                  <span className="font-mono tabular-nums opacity-70">{value.glassOpacityPct}%</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={92}
                  step={1}
                  aria-label="Glass Opacity"
                  value={value.glassOpacityPct}
                  onChange={(e) => updateCustom({ glassOpacityPct: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-current"
                />

                <div className="flex items-center justify-between pt-1 text-[10.5px]">
                  <span className="font-medium opacity-75">Corner Radius</span>
                  <span className="font-mono tabular-nums opacity-70">{value.cornerRadiusPx}px</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={24}
                  step={2}
                  aria-label="Corner Radius"
                  value={value.cornerRadiusPx}
                  onChange={(e) => updateCustom({ cornerRadiusPx: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-current"
                />
              </div>

              {/* 6. Dock & Layout Controls */}
              <div className="flex items-center justify-between border-t border-current/10 pt-2.5">
                <ElasticSwitch
                  checked={value.showDockLabels}
                  onCheckedChange={(checked) => updateCustom({ showDockLabels: checked })}
                  label="Dock tooltips"
                />
                {showEditLayout && onToggleEditLayout ? (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleEditLayout();
                      setOpen(false);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                      isEditingLayout
                        ? cn(
                            'border-emerald-500/45 bg-emerald-500/15',
                            value.dark ? 'text-emerald-300' : 'text-emerald-700'
                          )
                        : 'border-current/15 bg-current/[0.04] hover:bg-current/10',
                    )}
                  >
                    <Pencil className="h-3 w-3" />
                    {isEditingLayout ? 'Finish Layout' : 'Arrange Windows'}
                  </button>
                ) : null}
              </div>
            </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </div>
  );
}
