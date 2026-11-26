import * as React from 'react';
import { money, pct } from '@/lib/utils';

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

export function ChartTip({
  active,
  payload,
  label,
  formatter = 'money',
  labelFormatter,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  formatter?: 'money' | 'percent' | 'number' | 'raw';
  labelFormatter?: (label: string | number, payload?: Record<string, unknown>) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const firstPayload = payload[0]?.payload;
  return (
    <div className="chart-tooltip min-w-[132px]">
      <p className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#A1A1AA]">
        {labelFormatter ? labelFormatter(label ?? '', firstPayload) : String(label ?? '')}
      </p>
      <div className="space-y-1">
        {payload.map((item) => {
          const value = typeof item.value === 'number' ? item.value : Number(item.value ?? 0);
          const shown =
            formatter === 'money'
              ? `${value < 0 ? '-' : ''}${money(Math.abs(value))}`
              : formatter === 'percent'
                ? pct(value, 1)
                : formatter === 'number'
                  ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)
                  : String(item.value);
          return (
            <div key={String(item.dataKey ?? item.name)} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-[11px] text-[#8fa3bb]">
                <span
                  className="h-1.5 w-1.5 rounded-[1px]"
                  style={{ backgroundColor: item.color ?? '#60a5fa' }}
                />
                {item.name}
              </span>
              <span className="num text-[11.5px] font-medium text-[#e8f0fa]">{shown}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const AXIS_STYLE = {
  tick: { fill: '#71717A', fontSize: 10, fontFamily: 'Geist Mono Variable' },
  axisLine: false,
  tickLine: false,
} as const;

export const GRID_STROKE = '#182539';

export function ChartLegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[#A1A1AA]">
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
