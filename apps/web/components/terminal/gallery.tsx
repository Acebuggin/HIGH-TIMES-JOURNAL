'use client';

import { useCallback, useEffect, useId, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  Maximize2,
  Pencil,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface GalleryItem {
  id: string;
  url: string;
  thumbUrl: string;
  caption: string;
  category: string;
  symbol: string;
  tradeId: string;
  date: string;
  sortOrder: number;
  createdAt: string;
}

/**
 * Private screenshot gallery.
 *
 * Images are listed by trade (newest trade first) and by their stored sort
 * order inside that trade. Captions and ordering both go through the existing
 * owner-scoped PATCH /api/uploads/[id]; read-only accounts can view but never
 * see an edit control.
 */
export function Gallery({
  items,
  timezone,
  canEdit = false,
}: {
  items: GalleryItem[];
  timezone?: string;
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [captionDraft, setCaptionDraft] = useState('');
  const [editingCaption, setEditingCaption] = useState(false);
  const [savingCaption, setSavingCaption] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<1 | 2>(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [viewerNote, setViewerNote] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const visibleItems = items.filter((item) => !deletedIds.has(item.id));
  const viewerIndex = activeId === null ? -1 : visibleItems.findIndex((item) => item.id === activeId);
  const viewer = viewerIndex >= 0 ? (visibleItems[viewerIndex] ?? null) : null;

  const captionFor = useCallback(
    (item: GalleryItem) => captions[item.id] ?? item.caption,
    [captions]
  );

  const sameTrade = useCallback(
    (item: GalleryItem) => visibleItems.filter((entry) => entry.tradeId === item.tradeId),
    [visibleItems]
  );

  const openViewer = useCallback(
    (image: GalleryItem, editCaption = false) => {
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setActiveId(image.id);
      setCaptionDraft(captions[image.id] ?? image.caption);
      setEditingCaption(editCaption);
      setConfirmDeleteId(null);
      setZoom(1);
      setViewerNote(null);
    },
    [captions]
  );

  const closeViewer = useCallback(() => {
    setActiveId(null);
    setEditingCaption(false);
    setSavingCaption(false);
    setConfirmDeleteId(null);
    setZoom(1);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  const moveViewer = useCallback(
    (delta: number) => {
      const index = visibleItems.findIndex((item) => item.id === activeId);
      if (index < 0 || visibleItems.length < 2) return;
      const next = visibleItems[(index + delta + visibleItems.length) % visibleItems.length]!;
      setActiveId(next.id);
      setCaptionDraft(captions[next.id] ?? next.caption);
      setEditingCaption(false);
      setConfirmDeleteId(null);
      setZoom(1);
      setViewerNote(null);
    },
    [activeId, captions, visibleItems]
  );

  useEffect(() => {
    if (!viewer) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeViewer();
        return;
      }
      if (!editingCaption && event.key === 'ArrowLeft') {
        event.preventDefault();
        moveViewer(-1);
        return;
      }
      if (!editingCaption && event.key === 'ArrowRight') {
        event.preventDefault();
        moveViewer(1);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
  }, [closeViewer, editingCaption, moveViewer, viewer]);

  async function saveCaption(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || !viewer) return;
    const caption = captionDraft.trim().slice(0, 280);
    setSavingCaption(true);
    setViewerNote(null);
    try {
      const response = await fetch(`/api/uploads/${viewer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'The caption could not be saved.');
      }
      setCaptions((current) => ({ ...current, [viewer.id]: caption }));
      setEditingCaption(false);
      setViewerNote('Caption saved.');
      startTransition(() => router.refresh());
    } catch (cause) {
      setViewerNote(cause instanceof Error ? cause.message : 'The caption could not be saved.');
    } finally {
      setSavingCaption(false);
    }
  }

  async function reorder(image: GalleryItem, direction: -1 | 1) {
    if (!canEdit || pendingId) return;
    const group = sameTrade(image);
    const index = group.findIndex((entry) => entry.id === image.id);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= group.length) return;

    // Renumber this trade's visible images in their new order. This also
    // repairs duplicate positions that older data may contain.
    const next = group.slice();
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved!);
    const updates = next
      .map((entry, position) => ({ id: entry.id, sortOrder: position }))
      .filter(({ id, sortOrder }) => group.find((entry) => entry.id === id)!.sortOrder !== sortOrder);

    if (updates.length === 0) return;

    setPendingId(image.id);
    setActionError(null);
    try {
      const responses = await Promise.all(
        updates.map(({ id, sortOrder }) =>
          fetch(`/api/uploads/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sortOrder }),
          })
        )
      );
      if (responses.some((response) => !response.ok)) {
        throw new Error('The screenshot order could not be saved.');
      }
      startTransition(() => router.refresh());
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The screenshot order could not be saved.');
    } finally {
      setPendingId(null);
    }
  }

  async function deleteViewerImage(id: string) {
    if (!canEdit || deletingId) return;
    setDeletingId(id);
    setViewerNote(null);
    try {
      const response = await fetch(`/api/uploads/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'The screenshot could not be deleted.');
      }
      const remaining = visibleItems.filter((item) => item.id !== id);
      const currentIndex = visibleItems.findIndex((item) => item.id === id);
      setDeletedIds((current) => {
        const next = new Set(current);
        next.add(id);
        return next;
      });
      setConfirmDeleteId(null);
      setEditingCaption(false);
      setZoom(1);
      if (remaining.length === 0) {
        closeViewer();
      } else {
        const nextItem = remaining[Math.min(currentIndex, remaining.length - 1)]!;
        setActiveId(nextItem.id);
        setCaptionDraft(captions[nextItem.id] ?? nextItem.caption);
      }
      startTransition(() => router.refresh());
    } catch (cause) {
      setViewerNote(cause instanceof Error ? cause.message : 'The screenshot could not be deleted.');
    } finally {
      setDeletingId(null);
    }
  }

  if (visibleItems.length === 0) {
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

  const viewerGroup = viewer ? sameTrade(viewer) : [];
  const viewerPosition = viewer ? viewerGroup.findIndex((item) => item.id === viewer.id) : -1;
  const canMoveEarlier = viewerPosition > 0;
  const canMoveLater = viewerPosition >= 0 && viewerPosition < viewerGroup.length - 1;

  return (
    <>
      {actionError ? (
        <p role="alert" className="mb-2 rounded border border-[color:var(--color-loss)]/30 bg-[color:var(--color-loss)]/[0.06] px-2.5 py-1.5 text-[11.5px] text-[color:var(--color-loss)]">
          {actionError}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visibleItems.map((item) => {
          const group = sameTrade(item);
          const position = group.findIndex((entry) => entry.id === item.id);
          const hasEarlier = position > 0;
          const hasLater = position >= 0 && position < group.length - 1;
          const caption = captionFor(item);

          return (
            <div
              key={item.id}
              data-image-id={item.id}
              className="group relative overflow-hidden rounded-md border border-[color:var(--color-line-soft)] bg-[color:var(--color-canvas)] transition-colors focus-within:border-[color:var(--color-blue-400)] hover:border-[color:var(--color-line-strong)]"
            >
              <button
                type="button"
                onClick={() => openViewer(item)}
                aria-haspopup="dialog"
                aria-label={`Open ${item.symbol} screenshot: ${caption || item.category}`}
                className="block w-full text-left focus-visible:outline-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.thumbUrl}
                  alt={caption || `${item.symbol} screenshot`}
                  className="h-40 w-full object-cover transition-transform duration-200 group-hover:scale-[1.015]"
                  loading="lazy"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/95 via-black/55 to-transparent px-2 pb-2 pt-8">
                  <span className="min-w-0">
                    <span className="block truncate font-mono text-[10.5px] font-medium text-white">{item.symbol}</span>
                    <span className="block truncate text-[9.5px] capitalize text-[color:var(--color-muted)]">
                      {item.category.replaceAll('-', ' ')}
                    </span>
                  </span>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-white/15 bg-black/50 text-white opacity-70 transition-opacity group-hover:opacity-100">
                    <Maximize2 size={11} />
                  </span>
                </span>
              </button>

              {canEdit ? (
                <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => openViewer(item, true)}
                    className="grid h-7 w-7 place-items-center rounded border border-white/20 bg-black/70 text-white hover:bg-black"
                    aria-label="Edit caption"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void reorder(item, -1)}
                    disabled={!hasEarlier || pendingId !== null}
                    className="grid h-7 w-7 place-items-center rounded border border-white/20 bg-black/70 text-white hover:bg-black disabled:opacity-30"
                    aria-label="Move screenshot earlier"
                  >
                    {pendingId === item.id ? <Loader2 size={12} className="animate-spin" /> : <ChevronUp size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void reorder(item, 1)}
                    disabled={!hasLater || pendingId !== null}
                    className="grid h-7 w-7 place-items-center rounded border border-white/20 bg-black/70 text-white hover:bg-black disabled:opacity-30"
                    aria-label="Move screenshot later"
                  >
                    <ChevronDown size={13} />
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {viewer && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={dialogRef}
              className="fixed inset-0 z-[60] flex flex-col bg-black/95"
              role="dialog"
              aria-modal="true"
              aria-label="Screenshot viewer"
              aria-describedby={titleId}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeViewer();
              }}
            >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p id={titleId} className="truncate font-mono text-[12px] text-white">
                {viewer.symbol} · {viewer.category.replaceAll('-', ' ')}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted)]">
                {new Date(viewer.date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: timezone,
                })}
                {visibleItems.length > 1 ? ` · ${viewerIndex + 1} of ${visibleItems.length}` : null}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setZoom((current) => (current === 1 ? 2 : 1))}
                aria-pressed={zoom === 2}
                aria-label={zoom === 2 ? 'Zoom out to 1x' : 'Zoom in to 2x'}
              >
                {zoom === 2 ? <ZoomOut size={13} /> : <ZoomIn size={13} />}
                {zoom}x
              </Button>
              <Link
                href={`/ledger/${viewer.tradeId}`}
                className="hidden h-8 items-center rounded border border-white/15 px-2.5 text-[11px] text-[color:var(--color-blue-300)] hover:border-white/30 hover:text-white sm:inline-flex"
              >
                Open trade
              </Link>
              <button
                ref={closeRef}
                type="button"
                onClick={closeViewer}
                className="grid h-8 w-8 place-items-center rounded border border-white/15 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Close viewer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1">
            {visibleItems.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => moveViewer(-1)}
                  className="absolute left-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label="Previous screenshot"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => moveViewer(1)}
                  className="absolute right-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label="Next screenshot"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            ) : null}
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={viewer.url}
                alt={captionFor(viewer) || `${viewer.symbol} trade screenshot`}
                onClick={() => setZoom((current) => (current === 1 ? 2 : 1))}
                style={{ transform: `scale(${zoom})` }}
                className={cn(
                  'max-h-full max-w-full object-contain transition-transform duration-150',
                  zoom === 1 ? 'cursor-zoom-in' : 'cursor-zoom-out'
                )}
              />
            </div>
          </div>

          <div className="border-t border-white/10 px-4 py-2" onMouseDown={(event) => event.stopPropagation()}>
            {canEdit ? (
              editingCaption ? (
                <form onSubmit={saveCaption} className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
                  <label htmlFor={`${titleId}-caption`} className="sr-only">
                    Screenshot caption
                  </label>
                  <input
                    id={`${titleId}-caption`}
                    value={captionDraft}
                    onChange={(event) => setCaptionDraft(event.target.value)}
                    maxLength={280}
                    placeholder="Describe this screenshot"
                    className="h-8 min-w-[180px] flex-1 rounded border border-white/20 bg-black/60 px-2 text-[12px] text-white placeholder:text-[color:var(--color-muted-dim)] focus:border-white/50 focus:outline-none"
                    autoFocus
                  />
                  <Button type="submit" size="sm" disabled={savingCaption}>
                    {savingCaption ? <Loader2 size={13} className="animate-spin" /> : null}
                    Save caption
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingCaption(false);
                      setCaptionDraft(captionFor(viewer));
                      setViewerNote(null);
                    }}
                  >
                    Cancel
                  </Button>
                </form>
              ) : (
                <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
                  <p className="truncate text-[11.5px] text-[color:var(--color-muted)]">
                    {captionFor(viewer) || 'No caption'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void reorder(viewer, -1)}
                      disabled={!canMoveEarlier || pendingId !== null}
                    >
                      <ChevronUp size={13} /> Move earlier
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void reorder(viewer, 1)}
                      disabled={!canMoveLater || pendingId !== null}
                    >
                      <ChevronDown size={13} /> Move later
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setCaptionDraft(captionFor(viewer));
                        setEditingCaption(true);
                        setConfirmDeleteId(null);
                        setViewerNote(null);
                      }}
                    >
                      <Pencil size={13} /> Edit caption
                    </Button>
                    {confirmDeleteId === viewer.id ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={deletingId !== null}
                          onClick={() => void deleteViewerImage(viewer.id)}
                        >
                          {deletingId === viewer.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                          Confirm delete
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={deletingId !== null}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setConfirmDeleteId(viewer.id)}
                        aria-label="Delete screenshot"
                      >
                        <Trash2 size={13} /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              )
            ) : (
              <p className="mx-auto max-w-2xl truncate text-[11.5px] text-[color:var(--color-muted)]">
                {captionFor(viewer) || 'No caption'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 px-4 pb-3 text-[10.5px] text-[color:var(--color-muted)]">
            <p>Arrow keys navigate · Escape closes</p>
          </div>

          {viewerNote ? (
            <p role="status" className="px-4 pb-3 text-center text-[11px] text-amber-200">
              {viewerNote}
            </p>
          ) : null}
        </div>,
            document.body
          )
        : null}
    </>
  );
}
