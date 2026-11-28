'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Maximize2, X } from 'lucide-react';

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

export function Gallery({ items }: { items: GalleryItem[] }) {
  const [active, setActive] = useState<GalleryItem | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[color:var(--color-line)] bg-black/20 px-5 py-12 text-center">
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
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.id} className="group relative overflow-hidden rounded-xl border border-[color:var(--color-line-soft)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.thumbUrl} alt={item.caption || `${item.symbol} screenshot`} className="h-36 w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/90 to-transparent px-2 py-1.5">
              <div className="min-w-0">
                <p className="truncate font-mono text-[10px] text-white">{item.symbol}</p>
                <p className="truncate text-[9px] text-[color:var(--color-muted)]">{item.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setActive(item)}
                className="rounded bg-black/70 p-1 text-white"
                aria-label="Open screenshot"
              >
                <Maximize2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {active ? (
        <div className="fixed inset-0 z-[60] flex flex-col bg-black/95" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="font-mono text-[12px] text-white">{active.symbol}</p>
              <p className="text-[10px] text-[color:var(--color-muted)]">
                {active.category} · {new Date(active.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link href={`/ledger/${active.tradeId}`} className="text-[11px] text-[color:var(--color-blue-300)] hover:text-white">
                Open trade
              </Link>
              <button type="button" onClick={() => setActive(null)} className="rounded p-1 text-white" aria-label="Close">
                <X size={17} />
              </button>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={active.url} alt={active.caption || 'Trade screenshot'} className="max-h-full max-w-full object-contain" />
          </div>
        </div>
      ) : null}
    </>
  );
}
