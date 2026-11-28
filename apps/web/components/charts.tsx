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

const AXIS = { fontSize: 10, fill: '#5f6b82' } as const;
const GRID = '#141c2c';
const TOOLTIP = {
  background: '#0a0e19',
  border: '1px solid #1b2438',
  borderRadius: 10,
  fontSize: 12,
} as const;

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
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d7bff" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#3d7bff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS} stroke="#1b2438" minTickGap={40} />
          <YAxis tick={AXIS} stroke="#1b2438" tickFormatter={(value) => `$${Math.round(Number(value) / 100) / 10}k`} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#8894ab' }}
            formatter={(value: unknown) => [money(Number(value), 'USD', true), 'Equity']}
          />
          <ReferenceLine y={0} stroke="#2b3a5c" strokeDasharray="3 4" />
          <Area type="monotone" dataKey="equity" stroke="#5b91ff" strokeWidth={2} fill="url(#equityFill)" />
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
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="ddFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff5a6a" stopOpacity={0.05} />
              <stop offset="100%" stopColor="#ff5a6a" stopOpacity={0.3} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tick={AXIS} stroke="#1b2438" minTickGap={40} />
          <YAxis tick={AXIS} stroke="#1b2438" tickFormatter={(value) => money(Number(value), 'USD')} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#8894ab' }}
            formatter={(value: unknown) => [money(Number(value), 'USD'), 'Drawdown']}
          />
          <Area type="monotone" dataKey="drawdown" stroke="#ff5a6a" strokeWidth={1.6} fill="url(#ddFill)" />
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
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tick={AXIS} stroke="#1b2438" tickFormatter={(value) => money(Number(value), 'USD')} />
          <YAxis type="category" dataKey="label" tick={AXIS} stroke="#1b2438" width={96} />
          <Tooltip
            contentStyle={TOOLTIP}
            labelStyle={{ color: '#8894ab' }}
            formatter={(value: unknown) => [money(Number(value), 'USD', true), 'Net P&L']}
          />
          <ReferenceLine x={0} stroke="#2b3a5c" />
          <Bar dataKey="value" radius={[3, 3, 3, 3]} barSize={14}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.value >= 0 ? '#2fd48a' : '#ff5a6a'} fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
