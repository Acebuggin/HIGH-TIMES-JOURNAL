import * as React from 'react';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'blue' | 'green' | 'red' | 'amber' | 'violet' | 'outline';

const tones: Record<Tone, string> = {
  neutral: 'border-[#2A303B] bg-[#171B24] text-muted',
  blue: 'border-[#26365A] bg-[#121B31] text-accent-soft',
  green: 'border-[#1F3A2C] bg-[#0F2019] text-pos',
  red: 'border-[#432229] bg-[#241417] text-neg',
  amber: 'border-[#4A3A1A] bg-[#2B2111] text-[#F5C26B]',
  violet: 'border-[#332E52] bg-[#1D1B32] text-[#C4B5FD]',
  outline: 'border-[#2A303B] bg-transparent text-muted',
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
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-1.5 py-[1px] text-[10.5px] font-medium leading-[17px] tracking-[-0.005em]',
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
