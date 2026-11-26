import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus, X } from 'lucide-react';
import type { TradeImage } from '@/shared/types';
import { cn } from '@/lib/utils';

export function ImageViewer({
  images,
  initialIndex = 0,
  onClose,
  onOpenTrade,
}: {
  images: TradeImage[];
  initialIndex?: number;
  onClose: () => void;
  onOpenTrade?: (tradeId: string) => void;
}) {
  const [index, setIndex] = React.useState(initialIndex);
  const [zoom, setZoom] = React.useState(1);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const drag = React.useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const image = images[index];

  const go = React.useCallback(
    (delta: number) => {
      setIndex((current) => (current + delta + images.length) % images.length);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    },
    [images.length]
  );

  React.useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === '+' || event.key === '=') setZoom((z) => Math.min(4, z + 0.25));
      if (event.key === '-') setZoom((z) => Math.max(1, z - 0.25));
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [go, onClose]);

  React.useEffect(() => {
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  }, [index]);

  if (!image) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#030609]/96 backdrop-blur-sm">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#182437] px-4">
        <span className="num text-[11px] text-[#7f94ad]">
          {index + 1} / {images.length}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-medium text-[#F8FAFC]">
            {image.caption || image.category}
          </p>
          <p className="text-[10.5px] text-[#71717A]">
            {image.symbol ? `${image.symbol} · ` : ''}
            {image.category}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {onOpenTrade ? (
            <button
              type="button"
              onClick={() => {
                onOpenTrade(image.tradeId);
                onClose();
              }}
              className="mr-2 rounded-[7px] border border-[#3A4354] px-2.5 py-1.5 text-[11.5px] text-[#b9cbe0] transition-colors hover:bg-[#1B2029]"
            >
              Open trade
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, z - 0.25))}
            className="rounded-[7px] p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#1B2029] hover:text-ink"
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="num w-11 text-center text-[11px] text-[#8ba0b8]">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
            className="rounded-[7px] p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#1B2029] hover:text-ink"
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="rounded-[7px] p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#1B2029] hover:text-ink"
            aria-label="Reset zoom"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-[#242C3A]" />
          <button
            type="button"
            onClick={onClose}
            className="rounded-[7px] p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#2A1416] hover:text-[#F87171]"
            aria-label="Close viewer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        onWheel={(event) => {
          event.preventDefault();
          setZoom((z) => Math.min(4, Math.max(1, z + (event.deltaY < 0 ? 0.15 : -0.15))));
        }}
        onMouseDown={(event) => {
          if (zoom === 1) return;
          drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
        }}
        onMouseMove={(event) => {
          if (!drag.current) return;
          setOffset({
            x: drag.current.ox + (event.clientX - drag.current.x),
            y: drag.current.oy + (event.clientY - drag.current.y),
          });
        }}
        onMouseUp={() => {
          drag.current = null;
        }}
        onMouseLeave={() => {
          drag.current = null;
        }}
      >
        <img
          src={image.url}
          alt={image.caption || 'Trade screenshot'}
          draggable={false}
          className={cn(
            'max-h-full max-w-full select-none object-contain transition-transform duration-100',
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          )}
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
        />

        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#2a3b55] bg-[#131722]/80 text-[#F8FAFC] backdrop-blur transition-colors hover:bg-[#1A2130]"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#2a3b55] bg-[#131722]/80 text-[#F8FAFC] backdrop-blur transition-colors hover:bg-[#1A2130]"
              aria-label="Next image"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>

      <div className="flex h-[46px] shrink-0 items-center justify-center gap-3 border-t border-[#182437] px-4">
        <p className="text-[10.5px] text-[#5c718a]">
          Scroll to zoom · drag to pan · arrow keys to navigate · Esc to close
        </p>
      </div>
    </div>,
    document.body
  );
}
