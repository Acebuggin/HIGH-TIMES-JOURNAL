'use client';

import * as React from 'react';
import { RotateCcw, Settings2, X } from 'lucide-react';

export type ChartScaleMode = 'normal' | 'log' | 'percentage';

export interface BacktestChartSettings {
  upColor: string;
  downColor: string;
  showGrid: boolean;
  scaleMode: ChartScaleMode;
  timezone: string;
  showCountdown: boolean;
  spreadTicks: number;
  slippageTicks: number;
}

export const DEFAULT_CHART_SETTINGS: BacktestChartSettings = {
  upColor: '#10b981',
  downColor: '#f43f5e',
  showGrid: true,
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

export function BacktestSettingsModal({
  open,
  settings,
  onChange,
  onClose,
}: {
  open: boolean;
  settings: BacktestChartSettings;
  onChange: (next: BacktestChartSettings) => void;
  onClose: () => void;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Chart & Execution Settings"
        className="w-full max-w-lg rounded-2xl border border-[color:var(--color-line)] bg-white p-5 text-[color:var(--color-ink)] shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[color:var(--color-line)] pb-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-sky-500" />
            <h3 className="text-[14px] font-bold">Chart &amp; Execution Settings</h3>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Bullish Candle
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.upColor}
                onChange={(e) => onChange({ ...settings, upColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
              />
              <span className="font-mono text-[11px]">{settings.upColor}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Bearish Candle
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={settings.downColor}
                onChange={(e) => onChange({ ...settings, downColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[color:var(--color-line)] bg-transparent"
              />
              <span className="font-mono text-[11px]">{settings.downColor}</span>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Price Scale Mode
            </label>
            <select
              value={settings.scaleMode}
              onChange={(e) => onChange({ ...settings, scaleMode: e.target.value as ChartScaleMode })}
              className="w-full rounded-xl border border-[color:var(--color-line)] bg-white px-2.5 py-1.5 text-[12px] dark:bg-slate-800"
            >
              <option value="normal">Normal</option>
              <option value="log">Logarithmic</option>
              <option value="percentage">Percentage</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Chart Timezone
            </label>
            <select
              value={settings.timezone}
              onChange={(e) => onChange({ ...settings, timezone: e.target.value })}
              className="w-full rounded-xl border border-[color:var(--color-line)] bg-white px-2.5 py-1.5 text-[12px] dark:bg-slate-800"
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Bid/Ask Spread (Ticks)
            </label>
            <input
              type="number"
              min={0}
              max={10}
              value={settings.spreadTicks}
              onChange={(e) => onChange({ ...settings, spreadTicks: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full rounded-xl border border-[color:var(--color-line)] bg-white px-2.5 py-1.5 font-mono text-[12px] dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[color:var(--color-muted)]">
              Market Slippage (Ticks)
            </label>
            <input
              type="number"
              min={0}
              max={10}
              value={settings.slippageTicks}
              onChange={(e) => onChange({ ...settings, slippageTicks: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full rounded-xl border border-[color:var(--color-line)] bg-white px-2.5 py-1.5 font-mono text-[12px] dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 border-t border-[color:var(--color-line)] pt-3 text-[12px]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={settings.showGrid}
              onChange={(e) => onChange({ ...settings, showGrid: e.target.checked })}
            />
            <span>Show Chart Grid Lines</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={settings.showCountdown}
              onChange={(e) => onChange({ ...settings, showCountdown: e.target.checked })}
            />
            <span>Show Bar Countdown Timer</span>
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[color:var(--color-line)] pt-3">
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
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
