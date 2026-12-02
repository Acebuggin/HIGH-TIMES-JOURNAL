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

const AXIS = { fontSize: 11, fill: '#8b95a7' } as const;
const GRID = '#242c3a';
const TOOLTIP = {
  background: '#131722',
  border: '1px solid #242c3a',
  borderRadius: 8,
  fontSize: 12,
} as const;

function compactAxisMoney(value: number | string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '$0';
  if (Math.abs(amount) >= 1000) {
    const thousands = amount / 1000;
    return `$${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return `$${Math.round(amount)}`;
}

export function EquityChart({
  data,
  height = 260,
}: {
  data: { date: string; equity: number }[];
  height?: number;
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
          <XAxis dataKey="date" tick={AXIS} stroke="#242c3a" minTickGap={40} />
          <YAxis tick={AXIS} stroke="#242c3a" width={48} tickFormatter={compactAxisMoney} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#a1a1aa' }}
            formatter={(value: unknown) => [money(Number(value), 'USD', true), 'Equity']}
          />
          <ReferenceLine y={0} stroke="#2e394b" strokeDasharray="3 4" />
          <Area type="monotone" dataKey="equity" stroke="#60a5fa" strokeWidth={2} fill="url(#equityFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DrawdownChart({
  data,
  height = 180,
}: {
  data: { date: string; drawdown: number }[];
  height?: number;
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
          <XAxis dataKey="date" tick={AXIS} stroke="#242c3a" minTickGap={40} />
          <YAxis tick={AXIS} stroke="#242c3a" width={48} tickFormatter={compactAxisMoney} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#a1a1aa' }}
            formatter={(value: unknown) => [money(Number(value), 'USD'), 'Drawdown']}
          />
          <Area type="monotone" dataKey="drawdown" stroke="#f87171" strokeWidth={1.6} fill="url(#ddFill)" />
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
  const color = value == null ? '#4b5565' : safeValue >= 0.5 ? '#72c784' : '#60a5fa';

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={value == null ? `${label}: no data` : `${label}: ${Math.round(safeValue * 100)} percent`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#242c3a" strokeWidth="7" />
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
        <span className="font-mono text-[25px] font-semibold tracking-tight text-white">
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
