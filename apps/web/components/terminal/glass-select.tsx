'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GlassSelectOption {
  value: string;
  label: string;
}

export function GlassSelect({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  ariaLabel,
  icon,
  variant = 'pill',
  align = 'left',
  className,
  menuClassName,
}: {
  value: string;
  onChange: (next: string) => void;
  options: GlassSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  variant?: 'pill' | 'field';
  align?: 'left' | 'right';
  className?: string;
  menuClassName?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [coords, setCoords] = React.useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  }>({ top: 0, left: 0, width: 192, openUp: false });

  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 192);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 220 && rect.top > spaceBelow;
    const rawLeft = align === 'right' ? rect.right - menuWidth : rect.left;
    const left = Math.max(8, Math.min(rawLeft, window.innerWidth - menuWidth - 8));
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width: menuWidth,
      openUp,
    });
  }, [align]);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onReposition = () => updatePosition();
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [open, updatePosition]);

  const active = options.find((o) => o.value === value);
  const displayLabel = active ? active.label : placeholder;

  const menu = (
    <AnimatePresence>
      {open ? (
        <motion.div
          ref={menuRef}
          role="listbox"
          aria-label={ariaLabel}
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: coords.openUp ? 4 : -4, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: coords.openUp ? 4 : -4, scale: 0.97 }}
          transition={{ duration: reduceMotion ? 0 : 0.14 }}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            minWidth: coords.width,
            transform: coords.openUp ? 'translateY(-100%)' : undefined,
          }}
          className={cn(
            'sl-popover z-[120] max-h-64 overflow-y-auto rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-surface-elevated)] p-1.5 shadow-2xl backdrop-blur-xl',
            menuClassName
          )}
        >
          <div className="space-y-0.5">
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-[11.5px] transition',
                    selected
                      ? 'bg-[color:var(--color-accent-soft)] font-semibold text-[color:var(--color-ink)]'
                      : 'text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-line-soft)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-[color:var(--color-blue-400)]" /> : null}
                </button>
              );
            })}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return (
    <div className={cn('relative inline-block', variant === 'field' && 'w-full', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center justify-between gap-2 border border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-ink)] backdrop-blur-md transition hover:bg-[color:var(--color-panel-hover)] focus-ring',
          variant === 'pill'
            ? 'h-8 rounded-full px-3 text-[11.5px] font-medium'
            : 'h-9 w-full rounded-xl px-3 text-[12px] font-medium'
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {icon ? <span className="shrink-0 opacity-75">{icon}</span> : null}
          <span className={cn('truncate', !active && 'opacity-65')}>{displayLabel}</span>
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {mounted ? createPortal(menu, document.body) : null}
    </div>
  );
}
