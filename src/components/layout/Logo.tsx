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
          <stop offset="0" stopColor="#122036" />
          <stop offset="1" stopColor="#080e18" />
        </linearGradient>
        <linearGradient id="htt-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="url(#htt-bg)" stroke="#242C3A" strokeWidth="1.5" />
      <rect x="1" y="1" width="62" height="62" rx="15" stroke="#3B82F6" strokeOpacity="0.18" strokeWidth="1.5" />
      <path d="M19 20v24M39 20v24" stroke="#F8FAFC" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M19 32h20" stroke="#F8FAFC" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22 41l10.5-8.5L41 25" stroke="url(#htt-mark)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="43.5" cy="22.5" r="2.6" fill="#72C784" />
    </svg>
  );
}

export function Wordmark({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) return null;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[12.5px] font-semibold tracking-[0.1em] text-[#F8FAFC]">HIGH TIMES</span>
      </div>
      <div className="mt-[3px] flex items-center gap-2">
        <span className="text-[12.5px] font-semibold tracking-[0.24em] text-[#60A5FA]">TRADINGS</span>
        <span className="h-[3px] w-[3px] rounded-full bg-[#3A4354]" />
        <span className="text-[8px] font-medium uppercase tracking-[0.14em] text-[#71717A]">HTT</span>
      </div>
    </div>
  );
}
