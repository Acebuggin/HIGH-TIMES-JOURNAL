import * as React from 'react';
import { cn } from '@/lib/utils';

export function Progress({
  value,
  tone = 'blue',
  className,
  height = 6,
}: {
  value: number;
  tone?: 'blue' | 'green' | 'red' | 'amber';
  className?: string;
  height?: number;
}) {
  const colors = {
    blue: 'bg-accent',
    green: 'bg-pos',
    red: 'bg-neg',
    amber: 'bg-warn',
  };
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-[#1B2029]', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(Math.min(100, Math.max(0, value)))}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', colors[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
