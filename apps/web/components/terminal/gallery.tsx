'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

export interface GalleryItem {
  id: string;
  url: string;
  thumbUrl: string;
  caption: string;
  category: string;
  symbol: string;
  tradeId: string;
  date: string;
}

export function Gallery({ items, timezone }: { items: GalleryItem[]; timezone?: string }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const active = activeIndex === null ? null : items[activeIndex];

  const open = useCallback(
    (index: number) => {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setActiveIndex(index);
    },
    []
  );

  const close = useCallback(() => {
    setActiveIndex(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  const move = useCallback(
    (delta: number) => {
      setActiveIndex((index) => {
        if (index === null || items.length < 2) return index;
        return (index + delta + items.length) % items.length;
      });
    },
    [items.length]
  );

  useEffect(() => {
    if (!active) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        move(-1);
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        move(1);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [active, close, move]);

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-[color:var(--color-line)] bg-[color:var(--color-canvas)] px-5 py-12 text-center">
        <p className="text-[13px] text-white">No screenshots yet</p>
        <p className="mt-1 text-[12px] text-[color:var(--color-muted)]">
          Attach charts from any trade and they appear here.
        </p>
        <Link href="/ledger" className="mt-3 inline-block text-[12px] text-[color:var(--color-blue-300)] hover:text-white">
          Open the ledger →
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => open(index)}
            aria-haspopup="dialog"
            aria-label={`Open ${item.symbol} ${item.category} screenshot`}
            className="group relative block overflow-hidden rounded-md border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] text-left transition-colors hover:border-[color:var(--color-line-strong)] focus-visible:border-[color:var(--color-blue-400)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbUrl}
              alt={item.caption || `${item.symbol} ${item.category} screenshot`}
              className="h-40 w-full object-cover transition-transform duration-200 group-hover:scale-[1.015]"
              loading="lazy"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/95 via-black/55 to-transparent px-2 pb-2 pt-8">
              <div className="min-w-0">
                <p className="truncate font-mono text-[10.5px] font-medium text-white">{item.symbol}</p>
                <p className="truncate text-[9.5px] capitalize text-[color:var(--color-muted)]">
                  {item.category.replaceAll('-', ' ')}
                </p>
              </div>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-white/15 bg-black/50 text-white opacity-70 transition-opacity group-hover:opacity-100">
                <Maximize2 size={11} />
              </span>
            </div>
          </button>
        ))}
      </div>

      {active ? (
        <div
          ref={dialogRef}
          className="fixed inset-0 z-[60] flex flex-col bg-black/95"
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot viewer"
          aria-describedby={titleId}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p id={titleId} className="truncate font-mono text-[12px] text-white">
                {active.symbol} · {active.category.replaceAll('-', ' ')}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted)]">
                {new Date(active.date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: timezone,
                })}
                {items.length > 1 ? ` · ${activeIndex! + 1} of ${items.length}` : null}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href={`/ledger/${active.tradeId}`}
                className="hidden h-8 items-center rounded border border-white/15 px-2.5 text-[11px] text-[color:var(--color-blue-300)] hover:border-white/30 hover:text-white sm:inline-flex"
              >
                Open trade
              </Link>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="grid h-8 w-8 place-items-center rounded border border-white/15 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Close viewer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
            {items.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => move(-1)}
                  className="absolute left-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => move(1)}
                  className="absolute right-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label="Next screenshot"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.url}
              alt={active.caption || `${active.symbol} trade screenshot`}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 text-[10.5px] text-[color:var(--color-muted)]">
            <p className="truncate">{active.caption || 'No caption'}</p>
            <p className="hidden sm:block">Arrow keys navigate · Escape closes</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
