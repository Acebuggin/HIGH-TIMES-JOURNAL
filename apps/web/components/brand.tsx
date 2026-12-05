import Link from 'next/link';
import { cn } from '@/lib/utils';

export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#0E1118" stroke="#2E394B" />
      <path d="M8 8.5v15M8 16h6.5M14.5 8.5v15" stroke="#F8FAFC" strokeWidth="2.1" strokeLinecap="square" />
      <path d="M19 8.5h6.5M22.25 8.5v15" stroke="#93C5FD" strokeWidth="2.1" strokeLinecap="square" />
      <circle cx="22.25" cy="23.5" r="1.4" fill="#2563EB" />
    </svg>
  );
}

export function BrandWordmark({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark size={compact ? 26 : 30} />
      <span className="flex flex-col leading-none">
        <span className="text-[12px] font-semibold tracking-[0.12em] text-[color:var(--color-ink)]">HIGH TIMES</span>
        <span className="mt-1 text-[8.5px] font-medium tracking-[0.24em] text-[color:var(--color-muted-dim)]">
          TRADINGS
        </span>
      </span>
    </span>
  );
}

export function BrandLink({ href = '/', compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} aria-label="HIGH TIMES TRADINGS home" className="focus-ring rounded-md">
      <BrandWordmark compact={compact} />
    </Link>
  );
}
