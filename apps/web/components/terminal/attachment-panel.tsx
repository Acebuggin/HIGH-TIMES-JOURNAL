'use client';

import { useCallback, useEffect, useId, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eraser,
  ImagePlus,
  Loader2,
  Maximize2,
  Pencil,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Button, Select } from '@/components/ui';
import { bytes, cn } from '@/lib/utils';

export interface Attachment {
  id: string;
  url: string;
  thumbUrl: string;
  caption: string;
  category: string;
  byteSize: number;
  sortOrder?: number;
}

type Stroke = { color: string; points: { x: number; y: number }[] };

const CATEGORIES = [
  { value: 'before-entry', label: 'Before entry' },
  { value: 'entry', label: 'Entry' },
  { value: 'management', label: 'Management' },
  { value: 'exit', label: 'Exit' },
  { value: 'higher-timeframe', label: 'Higher timeframe' },
  { value: 'setup', label: 'Setup' },
  { value: 'mistake', label: 'Mistake' },
  { value: 'other', label: 'Other' },
];

const BRUSHES = [
  { value: '#ff5a6a', label: 'Red' },
  { value: '#f5c542', label: 'Yellow' },
  { value: '#2fd48a', label: 'Green' },
  { value: '#ffffff', label: 'White' },
];

async function renderWebp(file: File | Blob, maxEdge: number, quality: number): Promise<Blob | null> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 5000);
      canvas.toBlob(
        (blob) => {
          clearTimeout(timer);
          resolve(blob);
        },
        'image/webp',
        quality
      );
    });
  } catch {
    return null;
  } finally {
    bitmap.close?.();
  }
}

/**
 * Downscales in the browser so a 12 MP chart does not become a 6 MB upload.
 * Every step has a fallback: if a browser cannot decode or encode the image
 * (older Safari, some headless builds), the original file is uploaded and the
 * server validates it instead. The upload must never hang on a canvas call.
 */
async function toWebp(file: File, maxEdge = 2200): Promise<Blob> {
  return (await renderWebp(file, maxEdge, 0.9)) ?? file;
}

/**
 * Best-effort 480px WebP thumbnail for Trade Vault grids. Returns null on any
 * decode/encode failure so callers can fall back to the full-size key.
 */
async function toThumbWebp(file: File | Blob, maxEdge = 480): Promise<Blob | null> {
  return renderWebp(file, maxEdge, 0.78);
}

export function AttachmentPanel({
  tradeId,
  images,
  readOnly,
}: {
  tradeId: string;
  images: Attachment[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const viewerDialogRef = useRef<HTMLDivElement>(null);
  const viewerCloseRef = useRef<HTMLButtonElement>(null);
  const viewerTriggerRef = useRef<HTMLElement | null>(null);
  const viewerTitleId = useId();
  const [category, setCategory] = useState('entry');
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [orderedIds, setOrderedIds] = useState<string[] | null>(null);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [savingCaption, setSavingCaption] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [annotating, setAnnotating] = useState(false);
  const [brush, setBrush] = useState(BRUSHES[0]!.value);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewerNote, setViewerNote] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setOrderedIds(null);
  }, [images]);

  const orderedImages =
    orderedIds && orderedIds.length === images.length
      ? orderedIds
          .map((id) => images.find((item) => item.id === id))
          .filter((item): item is Attachment => Boolean(item))
      : images;

  const viewer = viewerIndex === null ? null : (orderedImages[viewerIndex] ?? null);

  const captionFor = useCallback(
    (image: Attachment) => captions[image.id] ?? image.caption,
    [captions]
  );

  const redraw = useCallback((list: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = Math.max(2, canvas.width / 500);
    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      context.strokeStyle = stroke.color;
      context.beginPath();
      stroke.points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.stroke();
    }
  }, []);

  useEffect(() => {
    redraw(strokes);
  }, [redraw, strokes]);

  const upload = useCallback(
    async (files: FileList | File[]) => {
      if (readOnly) {
        setError('An active membership is required to upload screenshots.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        for (const file of Array.from(files)) {
          if (!file.type.startsWith('image/')) {
            setError('Only image files can be attached.');
            continue;
          }
          const blob = await toWebp(file);
          const thumbBlob = await toThumbWebp(blob).catch(() => null);
          const body = new FormData();
          body.append('tradeId', tradeId);
          body.append('category', category);
          body.append('file', new File([blob], 'screenshot.webp', { type: 'image/webp' }));
          if (thumbBlob) {
            body.append('thumb', new File([thumbBlob], 'screenshot-thumb.webp', { type: 'image/webp' }));
          }
          const response = await fetch('/api/uploads', { method: 'POST', body });
          if (!response.ok) {
            const payload = (await response.json().catch(() => ({}))) as { error?: string };
            setError(payload.error ?? 'Upload failed.');
            break;
          }
        }
        startTransition(() => router.refresh());
      } catch {
        setError('Upload failed. Check the file and try again.');
      } finally {
        setBusy(false);
      }
    },
    [category, readOnly, router, tradeId]
  );

  async function remove(id: string) {
    if (readOnly) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/uploads/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? 'The screenshot could not be deleted.');
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError('The screenshot could not be deleted. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const openViewer = useCallback(
    (image: Attachment, startCaptionEdit = false) => {
      const index = orderedImages.findIndex((item) => item.id === image.id);
      if (index < 0) return;
      viewerTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setViewerIndex(index);
      setZoom(1);
      setStrokes([]);
      setAnnotating(false);
      setEditingCaption(startCaptionEdit);
      setCaptionDraft(captions[image.id] ?? image.caption);
      setViewerNote(null);
    },
    [captions, orderedImages]
  );

  const closeViewer = useCallback(() => {
    setViewerIndex(null);
    setEditingCaption(false);
    setSavingCaption(false);
    requestAnimationFrame(() => viewerTriggerRef.current?.focus());
  }, []);

  const moveViewer = useCallback(
    (delta: number) => {
      if (orderedImages.length < 2) return;
      setViewerIndex((index) => {
        if (index === null) return index;
        const nextIndex = (index + delta + orderedImages.length) % orderedImages.length;
        const nextImage = orderedImages[nextIndex];
        if (nextImage) setCaptionDraft(captions[nextImage.id] ?? nextImage.caption);
        return nextIndex;
      });
      setZoom(1);
      setStrokes([]);
      setAnnotating(false);
      setEditingCaption(false);
      setViewerNote(null);
    },
    [captions, orderedImages]
  );

  useEffect(() => {
    if (viewerIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    viewerCloseRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeViewer();
        return;
      }
      if (!annotating && !editingCaption && event.key === 'ArrowLeft') {
        event.preventDefault();
        moveViewer(-1);
        return;
      }
      if (!annotating && !editingCaption && event.key === 'ArrowRight') {
        event.preventDefault();
        moveViewer(1);
        return;
      }
      if (event.key !== 'Tab' || !viewerDialogRef.current) return;
      const focusable = Array.from(
        viewerDialogRef.current.querySelectorAll<HTMLElement>(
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
  }, [annotating, closeViewer, editingCaption, moveViewer, viewerIndex]);

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    if (readOnly) return;
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'));
    if (files.length === 0) return;
    event.preventDefault();
    void upload(files);
  }

  function canvasPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  }

  async function saveAnnotation() {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas || !viewer) return;
    if (strokes.length === 0) {
      setViewerNote('Draw on the chart before saving an annotation.');
      return;
    }
    setSaving(true);
    setViewerNote(null);
    try {
      const output = document.createElement('canvas');
      output.width = image.naturalWidth;
      output.height = image.naturalHeight;
      const context = output.getContext('2d');
      if (!context) throw new Error('This browser could not render the annotation.');
      context.drawImage(image, 0, 0, output.width, output.height);
      context.drawImage(canvas, 0, 0, output.width, output.height);
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/webp', 0.92));
      if (!blob) throw new Error('The annotated image could not be encoded.');

      const thumbBlob = await toThumbWebp(blob).catch(() => null);
      const body = new FormData();
      body.append('tradeId', tradeId);
      body.append('category', viewer.category);
      body.append('caption', `Annotated: ${viewer.caption || viewer.category}`.slice(0, 280));
      body.append('file', new File([blob], 'annotated.webp', { type: 'image/webp' }));
      if (thumbBlob) {
        body.append('thumb', new File([thumbBlob], 'screenshot-thumb.webp', { type: 'image/webp' }));
      }
      const response = await fetch('/api/uploads', { method: 'POST', body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'The annotation could not be saved.');
      }
      startTransition(() => router.refresh());
      closeViewer();
    } catch (cause) {
      setViewerNote(cause instanceof Error ? cause.message : 'The annotation could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function saveCaption(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || !viewer) return;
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

  async function reorder(index: number, direction: -1 | 1) {
    if (readOnly || reorderingId) return;
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= orderedImages.length) return;

    const current = orderedImages[index]!;
    const next = orderedImages.slice();
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved!);

    const updates = next
      .map((entry, position) => ({ id: entry.id, sortOrder: position }))
      .filter(({ id, sortOrder }) => {
        const existing = orderedImages.find((entry) => entry.id === id);
        return (existing?.sortOrder ?? -1) !== sortOrder;
      });

    if (updates.length === 0) return;

    setReorderingId(current.id);
    setError(null);
    setViewerNote(null);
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
      setOrderedIds(next.map((item) => item.id));
      if (viewerIndex !== null) {
        if (viewerIndex === index) setViewerIndex(targetIndex);
        else if (viewerIndex === targetIndex) setViewerIndex(index);
      }
      startTransition(() => router.refresh());
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'The screenshot order could not be saved.';
      setError(message);
      setViewerNote(message);
    } finally {
      setReorderingId(null);
    }
  }

  return (
    <div
      className={cn(
        'relative rounded-md outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[color:var(--color-blue-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--color-panel)]',
        dragOver && 'ring-2 ring-[color:var(--color-blue-400)] ring-offset-2 ring-offset-[color:var(--color-panel)]'
      )}
      tabIndex={0}
      role="group"
      aria-label="Trade screenshots. Drop or paste images here to attach them."
      onPaste={handlePaste}
      onDragEnter={(event) => {
        if (readOnly) return;
        event.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(event) => {
        if (readOnly) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        if (!readOnly && event.dataTransfer.files.length) void upload(event.dataTransfer.files);
      }}
    >
      {dragOver ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-md border-2 border-dashed border-[color:var(--color-blue-400)] bg-[color:var(--color-canvas)]/90 p-4 text-center">
          <div>
            <ImagePlus size={20} className="mx-auto text-[color:var(--color-blue-300)]" />
            <p className="mt-2 text-[12px] font-medium text-white">Drop charts to attach</p>
            <p className="mt-0.5 text-[10.5px] text-[color:var(--color-muted)]">They upload to this trade</p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files?.length) void upload(event.target.files);
            event.target.value = '';
          }}
        />
        <Select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 w-auto min-w-[150px] text-[12px]">
          {CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>
        <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()} disabled={busy || readOnly}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
          Add screenshots
        </Button>
        <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
          PNG, JPEG, WebP or AVIF · 8 MB max · drop or paste anywhere
        </span>
      </div>

      {error ? <p className="mt-2 text-[11.5px] text-[color:var(--color-loss)]">{error}</p> : null}

      {orderedImages.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-[color:var(--color-line)] bg-[color:var(--color-canvas)] px-4 py-8 text-center">
          <p className="text-[12px] text-[color:var(--color-muted)]">
            Drop a chart here, paste from the clipboard, or use Add screenshots.
          </p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {orderedImages.map((image, index) => {
            const caption = captionFor(image);
            const canMoveEarlier = index > 0;
            const canMoveLater = index < orderedImages.length - 1;
            return (
              <div key={image.id} className="group relative overflow-hidden rounded-lg border border-[color:var(--color-line-soft)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.thumbUrl} alt={caption || 'Trade screenshot'} className="h-28 w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                  <span className="min-w-0 truncate text-[9.5px] text-white">{caption || image.category}</span>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => openViewer(image)}
                      className="rounded bg-black/60 p-1 text-white"
                      aria-label="View full size"
                    >
                      <Maximize2 size={11} />
                    </button>
                    {!readOnly ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openViewer(image, true)}
                          className="rounded bg-black/60 p-1 text-white"
                          aria-label="Edit caption"
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void reorder(index, -1)}
                          disabled={!canMoveEarlier || reorderingId !== null}
                          className="rounded bg-black/60 p-1 text-white disabled:opacity-30"
                          aria-label="Move screenshot earlier"
                        >
                          {reorderingId === image.id ? <Loader2 size={11} className="animate-spin" /> : <ChevronUp size={11} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void reorder(index, 1)}
                          disabled={!canMoveLater || reorderingId !== null}
                          className="rounded bg-black/60 p-1 text-white disabled:opacity-30"
                          aria-label="Move screenshot later"
                        >
                          <ChevronDown size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void remove(image.id)}
                          className="rounded bg-black/60 p-1 text-[color:var(--color-loss)]"
                          aria-label="Delete screenshot"
                        >
                          <Trash2 size={11} />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewer && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={viewerDialogRef}
              className="fixed inset-0 z-[60] flex flex-col bg-black/95"
              role="dialog"
              aria-modal="true"
              aria-label="Screenshot viewer"
              aria-describedby={viewerTitleId}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeViewer();
              }}
            >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p id={viewerTitleId} className="truncate text-[12px] text-white">
                {captionFor(viewer) || viewer.category}
              </p>
              <p className="mt-0.5 text-[10px] text-[color:var(--color-muted)]">
                {orderedImages.length > 1 ? `${(viewerIndex ?? 0) + 1} of ${orderedImages.length} · ` : null}
                Arrow keys navigate · Escape closes
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="mr-1 hidden text-[10.5px] text-[color:var(--color-muted)] sm:inline">
                {bytes(viewer.byteSize)}
              </span>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  moveViewer(-1);
                }}
                disabled={orderedImages.length < 2}
                className="grid h-8 w-8 place-items-center rounded border border-white/15 text-white disabled:opacity-30 hover:bg-white/10"
                aria-label="Previous screenshot"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  moveViewer(1);
                }}
                disabled={orderedImages.length < 2}
                className="grid h-8 w-8 place-items-center rounded border border-white/15 text-white disabled:opacity-30 hover:bg-white/10"
                aria-label="Next screenshot"
              >
                <ChevronRight size={16} />
              </button>
              <button
                ref={viewerCloseRef}
                type="button"
                onClick={closeViewer}
                className="grid h-8 w-8 place-items-center rounded border border-white/15 text-white hover:bg-white/10"
                aria-label="Close viewer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div
            className="flex flex-1 items-center justify-center overflow-auto p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative inline-block" style={{ transform: `scale(${zoom})` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imageRef}
                src={viewer.url}
                alt={captionFor(viewer) || 'Trade screenshot'}
                className="block max-h-[calc(100vh-13rem)] max-w-[calc(100vw-2rem)] object-contain"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  const canvas = canvasRef.current;
                  if (canvas && image.naturalWidth > 0) {
                    canvas.width = image.naturalWidth;
                    canvas.height = image.naturalHeight;
                  }
                  redraw(strokes);
                }}
                onDoubleClick={() => setZoom((value) => (value === 1 ? 2 : 1))}
              />
              <canvas
                ref={canvasRef}
                className={cn('absolute inset-0 h-full w-full', annotating ? 'cursor-crosshair' : 'pointer-events-none')}
                style={{ touchAction: 'none' }}
                onPointerDown={(event) => {
                  if (!annotating || readOnly) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDrawing(true);
                  setViewerNote(null);
                  setStrokes((list) => [...list, { color: brush, points: [canvasPoint(event)] }]);
                }}
                onPointerMove={(event) => {
                  if (!drawing || !annotating) return;
                  event.preventDefault();
                  const point = canvasPoint(event);
                  setStrokes((list) => {
                    if (list.length === 0) return list;
                    const next = list.slice();
                    const last = next[next.length - 1]!;
                    next[next.length - 1] = { ...last, points: [...last.points, point] };
                    return next;
                  });
                }}
                onPointerUp={() => setDrawing(false)}
                onPointerCancel={() => setDrawing(false)}
              />
            </div>
          </div>

          <div className="px-4 pb-2 text-center text-[11px] text-[color:var(--color-muted)]" onClick={(event) => event.stopPropagation()}>
            {viewerNote ? <span className="text-amber-200">{viewerNote}</span> : annotating ? 'Draw directly on the chart, then save.' : null}
          </div>

          {!readOnly ? (
            <div className="border-t border-white/10 px-4 py-2" onClick={(event) => event.stopPropagation()}>
              {editingCaption ? (
                <form onSubmit={saveCaption} className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
                  <label htmlFor={`${viewerTitleId}-caption`} className="sr-only">
                    Screenshot caption
                  </label>
                  <input
                    id={`${viewerTitleId}-caption`}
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
                <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-[11.5px] text-[color:var(--color-muted)]">
                    {captionFor(viewer) || 'No caption'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => viewerIndex !== null && void reorder(viewerIndex, -1)}
                      disabled={viewerIndex === null || viewerIndex <= 0 || reorderingId !== null}
                    >
                      <ChevronUp size={13} /> Move earlier
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => viewerIndex !== null && void reorder(viewerIndex, 1)}
                      disabled={viewerIndex === null || viewerIndex >= orderedImages.length - 1 || reorderingId !== null}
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
                        setViewerNote(null);
                      }}
                    >
                      <Pencil size={13} /> Edit caption
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <div
            className="flex flex-wrap items-center justify-center gap-3 pb-5"
            onClick={(event) => event.stopPropagation()}
          >
            {!readOnly ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={annotating ? 'primary' : 'secondary'}
                  onClick={() => {
                    setAnnotating((value) => !value);
                    setViewerNote(null);
                  }}
                >
                  <Pencil size={13} /> {annotating ? 'Drawing on' : 'Annotate'}
                </Button>
                <div className="flex items-center gap-1">
                  {BRUSHES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      aria-label={`${item.label} pen`}
                      onClick={() => setBrush(item.value)}
                      className={cn(
                        'h-5 w-5 rounded-full border',
                        brush === item.value ? 'border-white ring-2 ring-white/40' : 'border-white/30'
                      )}
                      style={{ background: item.value }}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes((list) => list.slice(0, -1))}
                >
                  <Undo2 size={13} /> Undo
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes([])}
                >
                  <Eraser size={13} /> Clear
                </Button>
                <Button type="button" size="sm" onClick={() => void saveAnnotation()} disabled={saving}>
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  Save annotation
                </Button>
              </>
            ) : null}
            <span className="mx-1 h-4 w-px bg-white/15" />
            <Button type="button" size="sm" variant="secondary" onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}>
              Zoom out
            </Button>
            <span className="text-[11px] text-[color:var(--color-muted)]">{Math.round(zoom * 100)}%</span>
            <Button type="button" size="sm" variant="secondary" onClick={() => setZoom((value) => Math.min(4, value + 0.25))}>
              Zoom in
            </Button>
          </div>
        </div>,
            document.body
          )
        : null}
    </div>
  );
}
