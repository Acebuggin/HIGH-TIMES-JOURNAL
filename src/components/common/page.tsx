import * as React from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-faint">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.035em] text-ink">{title}</h1>
        {subtitle ? (
          <p className="mt-1.5 max-w-[760px] text-[12.5px] leading-relaxed text-muted">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  className,
  children,
  flat,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { flat?: boolean }) {
  return (
    <div className={cn(flat ? 'panel-flat' : 'panel', className)} {...props}>
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  subtitle,
  actions,
  className,
  compact,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-b border-line',
        compact ? 'px-4 py-2.5' : 'px-4 py-3.5',
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[11px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-1.5">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      {icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[10px] border border-line bg-[#0E1118] text-muted">
          {icon}
        </div>
      ) : null}
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-[390px] text-[11.5px] leading-relaxed text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-4 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Gauge({
  value,
  size = 52,
  label,
}: {
  value: number | null;
  size?: number;
  label?: string;
}) {
  const safe = value == null || Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#242C3A" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
                        stroke="#3B82F6"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - safe)}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="num text-[9.5px] font-medium text-muted">{label ?? `${Math.round(safe * 100)}%`}</span>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  tone = 'default',
  icon,
  spark,
  hint,
  gauge,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'default' | 'positive' | 'negative' | 'accent';
  icon?: React.ReactNode;
  spark?: React.ReactNode;
  hint?: React.ReactNode;
  gauge?: number | null;
  className?: string;
}) {
  const toneClass =
    tone === 'positive'
      ? 'text-pos'
      : tone === 'negative'
        ? 'text-neg'
        : tone === 'accent'
          ? 'text-accent-soft'
          : 'text-ink';
  return (
    <div className={cn('panel panel-hover relative overflow-hidden px-4 py-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {icon ? <span className="text-faint">{icon}</span> : null}
          <span className="text-[10px] font-semibold uppercase tracking-[0.085em] text-muted">{label}</span>
        </div>
        {hint}
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className={cn('num text-[28px] font-semibold leading-none tracking-[-0.04em]', toneClass)}>
          {value}
        </div>
        {gauge != null ? <Gauge value={gauge} /> : null}
      </div>
      <div className="mt-2 flex min-h-[16px] items-center gap-1.5 text-[10.5px] text-muted">{sub}</div>
      {spark ? <div className="pointer-events-none absolute inset-x-0 -bottom-2 h-10 opacity-60">{spark}</div> : null}
    </div>
  );
}

export function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: 'positive' | 'negative';
}) {
  return (
    <div className="min-w-0">
      <p className="text-[9.5px] font-medium uppercase tracking-[0.07em] text-faint">{label}</p>
      <p
        className={cn(
          'num mt-1 text-[13px] font-medium',
          tone === 'positive' ? 'text-pos' : tone === 'negative' ? 'text-neg' : 'text-ink'
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('label-caps', className)}>{children}</p>;
}
