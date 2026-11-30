'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eraser, ImagePlus, Loader2, Maximize2, Pencil, Save, Trash2, Undo2, X } from 'lucide-react';
import { Button, Select } from '@/components/ui';
import { bytes, cn } from '@/lib/utils';

export interface Attachment {
  id: string;
  url: string;
  thumbUrl: string;
  caption: string;
  category: string;
  byteSize: number;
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

/**
 * Downscales in the browser so a 12 MP chart does not become a 6 MB upload.
 * Every step has a fallback: if a browser cannot decode or encode the image
 * (older Safari, some headless builds), the original file is uploaded and the
 * server validates it instead. The upload must never hang on a canvas call.
 */
async function toWebp(file: File, maxEdge = 2200): Promise<Blob> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) => {
      const timer = setTimeout(() => resolve(file), 5000);
      canvas.toBlob(
        (blob) => {
          clearTimeout(timer);
          resolve(blob ?? file);
        },
        'image/webp',
        0.9
      );
    });
  } catch {
    return file;
  } finally {
    bitmap.close?.();
  }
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
  const [category, setCategory] = useState('entry');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Attachment | null>(null);
  const [zoom, setZoom] = useState(1);
  const [annotating, setAnnotating] = useState(false);
  const [brush, setBrush] = useState(BRUSHES[0]!.value);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewerNote, setViewerNote] = useState<string | null>(null);
  const [, startTransition] = useTransition();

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
          const body = new FormData();
          body.append('tradeId', tradeId);
          body.append('category', category);
          body.append('file', new File([blob], 'screenshot.webp', { type: 'image/webp' }));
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
    await fetch(`/api/uploads/${id}`, { method: 'DELETE' });
    setBusy(false);
    startTransition(() => router.refresh());
  }

  function openViewer(image: Attachment) {
    setViewer(image);
    setZoom(1);
    setStrokes([]);
    setAnnotating(false);
    setViewerNote(null);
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

      const body = new FormData();
      body.append('tradeId', tradeId);
      body.append('category', viewer.category);
      body.append('caption', `Annotated: ${viewer.caption || viewer.category}`.slice(0, 280));
      body.append('file', new File([blob], 'annotated.webp', { type: 'image/webp' }));
      const response = await fetch('/api/uploads', { method: 'POST', body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'The annotation could not be saved.');
      }
      startTransition(() => router.refresh());
      setViewer(null);
    } catch (cause) {
      setViewerNote(cause instanceof Error ? cause.message : 'The annotation could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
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
        <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">PNG, JPEG, WebP or AVIF · 8 MB max</span>
      </div>

      {error ? <p className="mt-2 text-[11.5px] text-[color:var(--color-loss)]">{error}</p> : null}

      {images.length === 0 ? (
        <div
          className="mt-3 rounded-xl border border-dashed border-[color:var(--color-line)] bg-black/20 px-4 py-8 text-center"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (event.dataTransfer.files.length) void upload(event.dataTransfer.files);
          }}
        >
          <p className="text-[12px] text-[color:var(--color-muted)]">Drop a chart here, or use Add screenshots.</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {images.map((image) => (
            <div key={image.id} className="group relative overflow-hidden rounded-lg border border-[color:var(--color-line-soft)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.thumbUrl} alt={image.caption || 'Trade screenshot'} className="h-28 w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
                <span className="truncate text-[9.5px] text-white">{image.category}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => openViewer(image)}
                    className="rounded bg-black/60 p-1 text-white"
                    aria-label="View full size"
                  >
                    <Maximize2 size={11} />
                  </button>
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => void remove(image.id)}
                      className="rounded bg-black/60 p-1 text-[color:var(--color-loss)]"
                      aria-label="Delete screenshot"
                    >
                      <Trash2 size={11} />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewer ? (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black/95"
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot viewer"
          onClick={() => setViewer(null)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <p className="text-[12px] text-white">{viewer.caption || viewer.category}</p>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[color:var(--color-muted)]">{bytes(viewer.byteSize)}</span>
              <button
                type="button"
                onClick={() => setViewer(null)}
                className="rounded p-1 text-white"
                aria-label="Close viewer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-auto p-4" onClick={(event) => event.stopPropagation()}>
            <div className="relative inline-block" style={{ transform: `scale(${zoom})` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imageRef}
                src={viewer.url}
                alt={viewer.caption || 'Trade screenshot'}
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
        </div>
      ) : null}
    </div>
  );
}
