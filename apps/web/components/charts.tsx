'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { money } from '@/lib/utils';

const AXIS = { fontSize: 11, fill: 'var(--color-chart-axis)' } as const;
const GRID = 'var(--color-chart-grid)';
const TOOLTIP = {
  background: 'var(--color-panel)',
  border: '1px solid var(--color-line)',
  borderRadius: 10,
  fontSize: 12,
  color: 'var(--color-ink)',
  backdropFilter: 'blur(16px)',
} as const;

function compactAxisMoney(value: number | string, currency = 'USD') {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return money(0, currency);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: Math.abs(amount) >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(amount) >= 1000 ? 1 : 0,
  }).format(amount);
}

export function EquityChart({
  data,
  height = 260,
  currency = 'USD',
}: {
  data: { date: string; equity: number }[];
  height?: number;
  currency?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center text-[12px] text-[color:var(--color-muted-dim)]">
        No closed trades in this range yet.
      </div>
    );
  }
  return (
    <div style={{ height }} className="w-full overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS} stroke="var(--color-line)" minTickGap={40} />
          <YAxis tick={AXIS} stroke="var(--color-line)" width={48} tickFormatter={(value) => compactAxisMoney(value, currency)} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: 'var(--color-muted)' }}
            formatter={(value: unknown) => [money(Number(value), currency, true), 'Equity']}
          />
          <ReferenceLine y={0} stroke="var(--color-line-strong)" strokeDasharray="3 4" />
          <Area type="monotone" dataKey="equity" stroke="var(--color-blue-400)" strokeWidth={2} fill="url(#equityFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DrawdownChart({
  data,
  height = 180,
  currency = 'USD',
}: {
  data: { date: string; drawdown: number }[];
  height?: number;
  currency?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-[140px] items-center justify-center text-[12px] text-[color:var(--color-muted-dim)]">
        Drawdown appears once trades are recorded.
      </div>
    );
  }
  return (
    <div style={{ height }} className="w-full overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="ddFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f87171" stopOpacity={0.05} />
              <stop offset="100%" stopColor="#f87171" stopOpacity={0.28} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS} stroke="var(--color-line)" minTickGap={40} />
          <YAxis tick={AXIS} stroke="var(--color-line)" width={48} tickFormatter={(value) => compactAxisMoney(value, currency)} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: 'var(--color-muted)' }}
            formatter={(value: unknown) => [money(Number(value), currency), 'Drawdown']}
          />
          <Area type="monotone" dataKey="drawdown" stroke="var(--color-loss)" strokeWidth={1.6} fill="url(#ddFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownBar({
  data,
  height = 240,
}: {
  data: { label: string; value: number }[];
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-[160px] items-center justify-center text-[12px] text-[color:var(--color-muted-dim)]">
        Not enough data for this breakdown.
      </div>
    );
  }
  return (
    <div style={{ height }} className="w-full overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={AXIS} stroke="#242c3a" tickFormatter={(value) => money(Number(value), 'USD')} />
          <YAxis type="category" dataKey="label" tick={AXIS} stroke="#242c3a" width={96} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#a1a1aa' }}
            formatter={(value: unknown) => [money(Number(value), 'USD', true), 'Net P&L']}
          />
          <ReferenceLine x={0} stroke="#2e394b" />
          <Bar dataKey="value" radius={[3, 3, 3, 3]} barSize={14}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.value >= 0 ? '#72c784' : '#f87171'} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MetricRing({
  value,
  label,
  detail,
  size = 140,
}: {
  value: number | null;
  label: string;
  detail?: string;
  size?: number;
}) {
  const safeValue = value == null ? 0 : Math.max(0, Math.min(1, value));
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * safeValue;
  const color = value == null ? 'var(--color-muted-dim)' : safeValue >= 0.5 ? 'var(--color-gain)' : 'var(--color-blue-400)';

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={value == null ? `${label}: no data` : `${label}: ${Math.round(safeValue * 100)} percent`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--color-line)" strokeWidth="7" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-[25px] font-semibold tracking-tight text-[color:var(--color-ink)]">
          {value == null ? '—' : `${Math.round(safeValue * 100)}%`}
        </span>
        <span className="mt-0.5 text-[10.5px] uppercase tracking-[0.09em] text-[color:var(--color-muted-dim)]">
          {label}
        </span>
        {detail ? <span className="mt-1 text-[10.5px] text-[color:var(--color-muted)]">{detail}</span> : null}
      </div>
    </div>
  );
}
