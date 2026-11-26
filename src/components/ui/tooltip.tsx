import * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

export const TooltipProvider = TooltipPrimitive.Provider;

export function Tooltip({
  content,
  children,
  side = 'top',
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
}) {
  return (
    <TooltipPrimitive.Root delayDuration={350}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="z-[80] max-w-[260px] rounded-[7px] border border-[#2b3d57] bg-[#0d1727] px-2.5 py-1.5 text-[11.5px] leading-snug text-[#d7e3f1] shadow-xl"
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-[#2b3d57]" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function InfoHint({ text, className }: { text: string; className?: string }) {
  return (
    <Tooltip content={text}>
      <span
        className={cn(
          'inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-[#3A4354] text-[9px] font-semibold text-faint',
          className
        )}
      >
        i
      </span>
    </Tooltip>
  );
}
