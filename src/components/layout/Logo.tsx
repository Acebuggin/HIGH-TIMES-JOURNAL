import { cn } from '@/lib/utils';

export function Monogram({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="htt-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#17233A" />
          <stop offset="1" stopColor="#080C13" />
        </linearGradient>
        <linearGradient id="htt-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#5B82FF" />
          <stop offset="1" stopColor="#9AB6FF" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="url(#htt-bg)" stroke="#232833" strokeWidth="1.5" />
      <rect x="1" y="1" width="62" height="62" rx="15" stroke="#5B82FF" strokeOpacity="0.2" strokeWidth="1.5" />
      <path d="M19 20v24M39 20v24" stroke="#F4F6FA" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M19 32h20" stroke="#F4F6FA" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22 41l10.5-8.5L41 25" stroke="url(#htt-mark)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="43.5" cy="22.5" r="2.6" fill="#5CD695" />
    </svg>
  );
}

export function Wordmark({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) return null;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[12.5px] font-semibold tracking-[0.1em] text-[#F4F6FA]">HIGH TIMES</span>
      </div>
      <div className="mt-[3px] flex items-center gap-2">
        <span className="text-[12.5px] font-semibold tracking-[0.24em] text-[#9AB6FF]">TRADINGS</span>
        <span className="h-[3px] w-[3px] rounded-full bg-[#343B49]" />
        <span className="text-[8px] font-medium uppercase tracking-[0.14em] text-[#68707D]">JOURNAL</span>
      </div>
    </div>
  );
}
