'use client';

import * as React from 'react';
import { Palette, RotateCcw, Settings2, Sliders, TrendingUp, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ChartScaleMode = 'normal' | 'log' | 'percentage';

export interface BacktestChartSettings {
  upColor: string;
  downColor: string;
  borderUpColor?: string;
  borderDownColor?: string;
  wickUpColor?: string;
  wickDownColor?: string;
  bgColor?: string;
  showGrid: boolean;
  showVertGrid?: boolean;
  showHorzGrid?: boolean;
  scaleMode: ChartScaleMode;
  timezone: string;
  showCountdown: boolean;
  spreadTicks: number;
  slippageTicks: number;
}

export const DEFAULT_CHART_SETTINGS: BacktestChartSettings = {
  upColor: '#10b981',
  downColor: '#f43f5e',
  borderUpColor: '#10b981',
  borderDownColor: '#f43f5e',
  wickUpColor: '#10b981',
  wickDownColor: '#f43f5e',
  bgColor: '',
  showGrid: true,
  showVertGrid: true,
  showHorzGrid: true,
  scaleMode: 'normal',
  timezone: 'America/New_York',
  showCountdown: true,
  spreadTicks: 1,
  slippageTicks: 0,
};

const TIMEZONE_OPTIONS = [
  { value: 'America/New_York', label: 'New York (EST/EDT)' },
  { value: 'America/Chicago', label: 'Chicago (CST/CDT)' },
  { value: 'UTC', label: 'UTC' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
];

type SettingsTab = 'symbol' | 'scales' | 'canvas' | 'trading';

export function BacktestSettingsModal({
  open,
  settings,
  onChange,
  onClose,
  isDark = false,
}: {
  open: boolean;
  settings: BacktestChartSettings;
  onChange: (next: BacktestChartSettings) => void;
  onClose: () => void;
  isDark?: boolean;
}) {
  const [tab, setTab] = React.useState<SettingsTab>('symbol');

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const borderUp = settings.borderUpColor ?? settings.upColor;
  const borderDown = settings.borderDownColor ?? settings.downColor;
  const wickUp = settings.wickUpColor ?? settings.upColor;
  const wickDown = settings.wickDownColor ?? settings.downColor;
  const vertGrid = settings.showVertGrid ?? settings.showGrid;
  const horzGrid = settings.showHorzGrid ?? settings.showGrid;

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Chart & Execution Settings"
        className={cn(
          'w-full max-w-2xl overflow-hidden rounded-2xl border border-[color:var(--color-line)] shadow-2xl',
          isDark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[color:var(--color-line)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-sky-500" />
            <h3 className="text-[14px] font-bold">Settings</h3>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="rounded-lg p-1 text-[color:var(--color-muted)] hover:bg-current/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-[300px] sm:grid-cols-[165px_1fr]">
          {/* TradingView Left Sidebar Tabs */}
          <div
            className={cn(
              'border-b border-[color:var(--color-line)] p-2 sm:border-r sm:border-b-0',
              isDark ? 'bg-slate-950/60' : 'bg-slate-50/90'
            )}
          >
            {(
              [
                { id: 'symbol', label: 'Symbol', icon: TrendingUp },
                { id: 'scales', label: 'Scales & Lines', icon: Sliders },
                { id: 'canvas', label: 'Canvas', icon: Palette },
                { id: 'trading', label: 'Trading', icon: Settings2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[12px] font-semibold transition',
                    tab === item.id
                      ? 'bg-sky-500/15 text-sky-500'
                      : 'text-[color:var(--color-muted)] hover:bg-current/5 hover:text-[color:var(--color-ink)]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5">
            {tab === 'symbol' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[color:var(--color-muted)]">
                    Candles Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        label: 'Classic',
                        up: '#10b981',
                        down: '#f43f5e',
                        wickUp: '#10b981',
                        wickDown: '#f43f5e',
                      },
                      {
                        label: 'Monochrome',
                        up: '#e2e8f0',
                        down: '#0f172a',
                        wickUp: '#475569',
                        wickDown: '#475569',
                      },
                      {
                        label: 'Electric',
                        up: '#06b6d4',
                        down: '#ec4899',
                        wickUp: '#06b6d4',
                        wickDown: '#ec4899',
                      },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            upColor: preset.up,
                            downColor: preset.down,
                            borderUpColor: preset.up,
                            borderDownColor: preset.down,
                            wickUpColor: preset.wickUp,
                            wickDownColor: preset.wickDown,
                          })
                        }
                        className="rounded-lg border border-[color:var(--color-line)] px-2 py-1 text-[10.5px] font-semibold hover:bg-current/5"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 items-center gap-3 text-[12px]">
                  <span className="font-medium">Body</span>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={settings.upColor}
                      onChange={(e) => onChange({ ...settings, upColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bull</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={settings.downColor}
                      onChange={(e) => onChange({ ...settings, downColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bear</span>
                  </label>

                  <span className="font-medium">Borders</span>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={borderUp}
                      onChange={(e) => onChange({ ...settings, borderUpColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bull</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={borderDown}
                      onChange={(e) => onChange({ ...settings, borderDownColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bear</span>
                  </label>

                  <span className="font-medium">Wick</span>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={wickUp}
                      onChange={(e) => onChange({ ...settings, wickUpColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bull</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="color"
                      value={wickDown}
                      onChange={(e) => onChange({ ...settings, wickDownColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    <span className="text-[11px] opacity-75">Bear</span>
                  </label>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                    Timezone
                  </label>
                  <select
                    aria-label="Timezone"
                    value={settings.timezone}
                    onChange={(e) => onChange({ ...settings, timezone: e.target.value })}
                    className={cn(
                      'w-full rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 text-[12px]',
                      isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
                    )}
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            {tab === 'scales' ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                    Price Scale Mode
                  </label>
                  <select
                    aria-label="Price Scale Mode"
                    value={settings.scaleMode}
                    onChange={(e) => onChange({ ...settings, scaleMode: e.target.value as ChartScaleMode })}
                    className={cn(
                      'w-full rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 text-[12px]',
                      isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
                    )}
                  >
                    <option value="normal">Normal</option>
                    <option value="log">Logarithmic</option>
                    <option value="percentage">Percentage</option>
                  </select>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={settings.showCountdown}
                    onChange={(e) => onChange({ ...settings, showCountdown: e.target.checked })}
                  />
                  <span>Countdown to bar close</span>
                </label>
              </div>
            ) : null}

            {tab === 'canvas' ? (
              <div className="space-y-4 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Chart Background</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Chart Background Color"
                      value={settings.bgColor || '#0f172a'}
                      onChange={(e) => onChange({ ...settings, bgColor: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
                    />
                    {settings.bgColor ? (
                      <button
                        type="button"
                        onClick={() => onChange({ ...settings, bgColor: '' })}
                        className="rounded-lg border border-[color:var(--color-line)] px-2 py-1 text-[10.5px]"
                      >
                        Auto Theme
                      </button>
                    ) : (
                      <span className="text-[11px] opacity-65">Auto Theme</span>
                    )}
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={vertGrid}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        showVertGrid: e.target.checked,
                        showGrid: e.target.checked || horzGrid,
                      })
                    }
                  />
                  <span>Vertical grid lines</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={horzGrid}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        showHorzGrid: e.target.checked,
                        showGrid: vertGrid || e.target.checked,
                      })
                    }
                  />
                  <span>Horizontal grid lines</span>
                </label>
              </div>
            ) : null}

            {tab === 'trading' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                    Bid/Ask Spread (Ticks)
                  </label>
                  <input
                    type="number"
                    aria-label="Bid/Ask Spread (Ticks)"
                    min={0}
                    max={10}
                    value={settings.spreadTicks}
                    onChange={(e) => onChange({ ...settings, spreadTicks: Math.max(0, Number(e.target.value) || 0) })}
                    className={cn(
                      'w-full rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 font-mono text-[12px]',
                      isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
                    )}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
                    Market Slippage (Ticks)
                  </label>
                  <input
                    type="number"
                    aria-label="Market Slippage (Ticks)"
                    min={0}
                    max={10}
                    value={settings.slippageTicks}
                    onChange={(e) => onChange({ ...settings, slippageTicks: Math.max(0, Number(e.target.value) || 0) })}
                    className={cn(
                      'w-full rounded-xl border border-[color:var(--color-line)] px-2.5 py-1.5 font-mono text-[12px]',
                      isDark ? 'bg-slate-800 text-slate-100' : 'bg-white text-slate-900'
                    )}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[color:var(--color-line)] px-5 py-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_CHART_SETTINGS)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] font-semibold text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-500 px-4 py-1.5 text-[12px] font-bold text-white hover:bg-sky-600"
          >
            Ok
          </button>
        </div>
      </div>
    </div>
  );
}
