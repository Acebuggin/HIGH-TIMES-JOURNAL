import * as React from 'react';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'blue' | 'green' | 'red' | 'amber' | 'violet' | 'outline';

const tones: Record<Tone, string> = {
  neutral: 'bg-[#1A2130] text-muted border-[#2A3140]',
  blue: 'bg-[#14243D] text-accent-soft border-[#24405F]',
  green: 'bg-[#11241B] text-pos border-[#1F3A2B]',
  red: 'bg-[#2A1416] text-neg border-[#4A2229]',
  amber: 'bg-[#2B2111] text-[#FBBF24] border-[#4A3A1A]',
  violet: 'bg-[#1D1B32] text-[#C4B5FD] border-[#332E52]',
  outline: 'bg-transparent text-muted border-[#2A3140]',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
  dot,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] border px-1.5 py-[1px] text-[10.5px] font-medium leading-[17px]',
        tones[tone],
        className
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" /> : null}
      {children}
    </span>
  );
}

export function DirectionBadge({ direction }: { direction: 'long' | 'short' }) {
  return (
    <Badge tone={direction === 'long' ? 'green' : 'red'}>
      {direction === 'long' ? 'Long' : 'Short'}
    </Badge>
  );
}

export function ResultBadge({ value }: { value: number }) {
  const tone = value > 0.004 ? 'green' : value < -0.004 ? 'red' : 'neutral';
  return <Badge tone={tone}>{value > 0.004 ? 'Win' : value < -0.004 ? 'Loss' : 'Scratch'}</Badge>;
}
