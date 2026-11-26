import * as React from 'react';
import {
  Camera,
  CheckCheck,
  Clock,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Tag,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, DirectionBadge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ImageViewer } from '@/components/common/ImageViewer';
import { fileToDataUrl, getApi, isElectron } from '@/lib/api';
import { cn, formatDate, formatDateTime, friendlyError, money, signedMoney } from '@/lib/utils';
import { durationMs, formatDuration } from '@/shared/calc';
import { IMAGE_CATEGORIES } from '@/shared/instruments';
import type { TradeDetail as TradeDetailType, TradeImage } from '@/shared/types';

export function TradeDetailDialog() {
  const {
    detailId,
    closeTradeDetail,
    openTradeDetail,
    openTradeForm,
    accounts,
    strategies,
    settings,
    saveTrade,
    deleteTrade,
    duplicateTrade,
    addImages,
    updateImage,
    deleteImage,
  } = useJournal();
  const { toast } = useToast();
  const [detail, setDetail] = React.useState<TradeDetailType | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [viewerIndex, setViewerIndex] = React.useState<number | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const fileInput = React.useRef<HTMLInputElement>(null);
  const dropRef = React.useRef<HTMLDivElement>(null);

  const load = React.useCallback(async () => {
    if (!detailId) return;
    setLoading(true);
    try {
      const api = await getApi();
      const trade = await api.getTrade(detailId);
      setDetail(trade);
      setError(null);
    } catch (loadError) {
      setError(friendlyError(loadError));
    } finally {
      setLoading(false);
    }
  }, [detailId]);

  React.useEffect(() => {
    setDetail(null);
    setError(null);
    setViewerIndex(null);
    if (detailId) void load();
  }, [detailId, load]);

  const uploadPayload = React.useCallback(
    async (files: File[]): Promise<{ path?: string; name: string; dataUrl?: string }[]> => {
      const payload: { path?: string; name: string; dataUrl?: string }[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        if (isElectron && window.htt?.getPathForFile) {
          const path = window.htt.getPathForFile(file);
          if (path) {
            payload.push({ path, name: file.name });
            continue;
          }
        }
        const dataUrl = await fileToDataUrl(file);
        payload.push({ name: file.name, dataUrl });
      }
      return payload;
    },
    []
  );

  const addFiles = React.useCallback(
    async (files: File[]) => {
      if (!detailId || files.length === 0) return;
      setUploading(true);
      try {
        const payload = await uploadPayload(files);
        if (payload.length === 0) throw new Error('No supported images were selected.');
        await addImages(detailId, payload);
        await load();
        toast({ title: `${payload.length} screenshot${payload.length === 1 ? '' : 's'} added`, tone: 'success' });
      } catch (uploadError) {
        toast({ title: 'Could not add screenshots', description: friendlyError(uploadError), tone: 'error' });
      } finally {
        setUploading(false);
      }
    },
    [addImages, detailId, load, toast, uploadPayload]
  );

  const browse = async () => {
    if (isElectron) {
      const api = await getApi();
      const paths = await api.openFiles();
      if (paths.length === 0) return;
      setUploading(true);
      try {
        await addImages(
          detailId!,
          paths.map((path) => ({ path, name: path.split(/[\\/]/).pop() ?? 'screenshot' }))
        );
        await load();
        toast({ title: `${paths.length} screenshot${paths.length === 1 ? '' : 's'} added`, tone: 'success' });
      } catch (browseError) {
        toast({ title: 'Could not add screenshots', description: friendlyError(browseError), tone: 'error' });
      } finally {
        setUploading(false);
      }
    } else {
      fileInput.current?.click();
    }
  };

  React.useEffect(() => {
    if (!detailId) return;
    const onPaste = (event: ClipboardEvent) => {
      if (!event.clipboardData) return;
      const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'));
      if (files.length > 0) {
        event.preventDefault();
        void addFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles, detailId]);

  const account = accounts.find((entry) => entry.id === detail?.accountId);
  const strategy = strategies.find((entry) => entry.id === detail?.strategyId);
  const pnl = detail ? (detail.pnlOverride ?? detail.netPnl) : 0;
  const brokerDiff =
    detail?.brokerPnl != null ? detail.brokerPnl - (detail.pnlOverride ?? detail.netPnl) : null;

  const updateCaption = async (image: TradeImage, caption: string) => {
    if (!detail) return;
    try {
      await updateImage(image.id, { caption });
      setDetail({
        ...detail,
        images: detail.images.map((entry) => (entry.id === image.id ? { ...entry, caption } : entry)),
      });
    } catch (updateError) {
      toast({ title: 'Could not update caption', description: friendlyError(updateError), tone: 'error' });
    }
  };

  const updateCategory = async (image: TradeImage, category: string) => {
    if (!detail) return;
    try {
      await updateImage(image.id, { category: category as TradeImage['category'] });
      setDetail({
        ...detail,
        images: detail.images.map((entry) =>
          entry.id === image.id ? { ...entry, category: category as TradeImage['category'] } : entry
        ),
      });
    } catch (updateError) {
      toast({ title: 'Could not update category', description: friendlyError(updateError), tone: 'error' });
    }
  };

  const removeImage = async (image: TradeImage) => {
    try {
      await deleteImage(image.id);
      setDetail(detail ? { ...detail, images: detail.images.filter((entry) => entry.id !== image.id) } : detail);
      toast({ title: 'Screenshot removed', tone: 'success' });
    } catch (removeError) {
      toast({ title: 'Could not remove screenshot', description: friendlyError(removeError), tone: 'error' });
    }
  };

  return (
    <>
      <Dialog
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) closeTradeDetail();
        }}
      >
        <DialogContent wide className="max-w-[1040px]">
          {loading && !detail ? (
            <div className="flex h-[420px] items-center justify-center text-[12px] text-muted">Loading trade…</div>
          ) : error ? (
            <div className="flex h-[320px] flex-col items-center justify-center gap-2">
              <p className="text-[13px] text-[#F87171]">{error}</p>
              <Button variant="secondary" size="sm" onClick={closeTradeDetail}>
                Close
              </Button>
            </div>
          ) : detail ? (
            <>
              <DialogHeader className="pr-12">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[17px] font-semibold tracking-[-0.02em] text-ink">{detail.symbol}</span>
                  <DirectionBadge direction={detail.direction} />
                  <Badge tone="outline">{detail.quantity} contract{detail.quantity === 1 ? '' : 's'}</Badge>
                  {detail.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Unreviewed</Badge>}
                  {detail.importBatchId ? <Badge tone="violet">Imported</Badge> : null}
                  <span className="ml-auto num text-[20px] font-semibold tracking-[-0.03em]" style={{ color: pnl >= 0 ? '#72C784' : '#f87171' }}>
                    {signedMoney(pnl, settings.currency)}
                  </span>
                </div>
                <DialogDescription>
                  {formatDateTime(detail.exitTime, settings.timezone)} · {account?.name ?? 'Unknown account'}
                  {strategy ? ` · ${strategy.name}` : ''}
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="p-0">
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
                  <div className="min-w-0 border-b border-line-soft px-6 py-5 lg:border-b-0 lg:border-r">
                    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[9px] border border-[#242C3A] bg-[#242C3A]">
                      {[
                        ['Entry', `${detail.entryPrice}`, formatDate(detail.entryTime, settings.timezone, 'MMM d · h:mm a')],
                        ['Exit', `${detail.exitPrice}`, formatDate(detail.exitTime, settings.timezone, 'MMM d · h:mm a')],
                        ['Hold time', formatDuration(durationMs(detail)), detail.session ?? 'Session not set'],
                        ['Gross P&L', signedMoney(detail.grossPnl, settings.currency), 'Before fees'],
                        ['Fees', money(detail.fees, { currency: settings.currency }), 'Commission & exchange'],
                        ['Net P&L', signedMoney(pnl, settings.currency), detail.pnlOverride != null ? 'Manual override active' : 'Calculated'],
                        ['Points', `${detail.points}`, `${detail.ticks} ticks`],
                        ['Risk', detail.riskAmount != null ? money(detail.riskAmount, { currency: settings.currency }) : '—', detail.rMultiple != null ? `${detail.rMultiple}R result` : 'No stop recorded'],
                        ['Grade / Quality', detail.grade ?? '—', detail.setupQuality ? `${detail.setupQuality}/5 setup` : 'Unrated'],
                      ].map(([label, value, sub]) => (
                        <div key={label} className="bg-[#131722] px-3 py-2.5">
                          <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-[#71717A]">{label}</p>
                          <p className="num mt-1 text-[13px] font-medium text-[#e3edf8]">{value}</p>
                          <p className="mt-0.5 text-[9.5px] text-[#5d7189]">{sub}</p>
                        </div>
                      ))}
                    </div>

                    {detail.brokerPnl != null ? (
                      <div className="mt-2.5 flex items-center justify-between rounded-[8px] border border-[#1f3049] bg-[#131722] px-3 py-2">
                        <div>
                          <p className="text-[10px] font-medium text-[#8297af]">Broker-reported P&L</p>
                          <p className="text-[9.5px] text-[#5f748d]">Preserved separately from HTT calculations</p>
                        </div>
                        <div className="text-right">
                          <p className="num text-[12.5px] text-[#F8FAFC]">{signedMoney(detail.brokerPnl, settings.currency)}</p>
                          {brokerDiff != null && Math.abs(brokerDiff) > 0.01 ? (
                            <p className={cn('num text-[9.5px]', brokerDiff > 0 ? 'text-[#FBBF24]' : 'text-[#f87171]')}>
                              {brokerDiff > 0 ? '+' : ''}
                              {money(brokerDiff, { currency: settings.currency })} discrepancy
                            </p>
                          ) : (
                            <p className="text-[9.5px] text-[#5f748d]">Matches calculation</p>
                          )}
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-4 space-y-3">
                      <div>
                        <p className="label-caps mb-1.5">Context</p>
                        <div className="flex flex-wrap gap-1.5">
                          {strategy ? <Badge tone="blue">{strategy.name}</Badge> : <Badge tone="outline">No strategy</Badge>}
                          {detail.session ? <Badge tone="neutral">{detail.session}</Badge> : null}
                          {detail.emotion ? <Badge tone="violet">{detail.emotion}</Badge> : null}
                          {detail.tags.map((tag) => (
                            <Badge key={tag} tone="outline">
                              <Tag className="h-2.5 w-2.5" />
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {detail.mistakes.length > 0 ? (
                        <div>
                          <p className="label-caps mb-1.5">Recorded mistakes</p>
                          <div className="flex flex-wrap gap-1.5">
                            {detail.mistakes.map((mistake) => (
                              <Badge key={mistake} tone="red">
                                {mistake}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {detail.notes ? (
                        <div>
                          <p className="label-caps mb-1">Notes</p>
                          <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#A1A1AA]">{detail.notes}</p>
                        </div>
                      ) : null}
                      {detail.lessons ? (
                        <div>
                          <p className="label-caps mb-1">Lessons</p>
                          <p className="whitespace-pre-wrap text-[11.5px] leading-relaxed text-[#A1A1AA]">{detail.lessons}</p>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div
                    ref={dropRef}
                    className={cn(
                      'relative min-w-0 px-6 py-5 transition-colors',
                      dragActive && 'bg-[#0e1d31]'
                    )}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragActive(false);
                      void addFiles(Array.from(event.dataTransfer.files));
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <p className="text-[12px] font-semibold text-[#F8FAFC]">Screenshots</p>
                        <p className="text-[10px] text-[#6e839c]">
                          Drop files, paste from clipboard, or browse
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={browse} loading={uploading}>
                        <Plus className="h-3 w-3" />
                        Add
                      </Button>
                    </div>

                    {detail.images.length === 0 ? (
                      <button
                        type="button"
                        onClick={browse}
                        className="flex h-[170px] w-full flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#3A4354] bg-[#0E1118]/40 text-center transition-colors hover:border-[#35507a] hover:bg-[#0c1829]"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#3A4354] bg-[#131722]">
                          <UploadCloud className="h-4 w-4 text-[#708aa8]" />
                        </span>
                        <span className="text-[11.5px] text-[#A1A1AA]">Add your first chart screenshot</span>
                        <span className="text-[10px] text-[#5c718a]">PNG, JPG, WEBP or GIF · up to 30 MB</span>
                      </button>
                    ) : (
                      <div className="scroll-thin grid max-h-[360px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                        {detail.images.map((image, index) => (
                          <div key={image.id} className="overflow-hidden rounded-[9px] border border-[#223249] bg-[#0E1118]">
                            <button
                              type="button"
                              onClick={() => setViewerIndex(index)}
                              className="group relative block w-full"
                            >
                              <img
                                src={image.thumbUrl || image.url}
                                alt={image.caption || 'Trade screenshot'}
                                className="h-[118px] w-full object-cover transition-opacity group-hover:opacity-85"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-[#050a12]/0 opacity-0 transition-all group-hover:bg-[#050a12]/40 group-hover:opacity-100">
                                <ExternalLink className="h-4 w-4 text-white" />
                              </span>
                            </button>
                            <div className="space-y-1.5 p-2">
                              <div className="flex items-center gap-1.5">
                                <Input
                                  defaultValue={image.caption}
                                  placeholder="Caption"
                                  className="h-6 border-transparent bg-transparent px-1 text-[10.5px] focus:border-[#3A4354]"
                                  onBlur={(event) => {
                                    if (event.target.value !== image.caption) {
                                      void updateCaption(image, event.target.value);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => void removeImage(image)}
                                  className="rounded p-1 text-[#647992] transition-colors hover:bg-[#2A1416] hover:text-[#f87171]"
                                  aria-label="Delete screenshot"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                              <Select
                                compact
                                value={image.category}
                                onValueChange={(value) => void updateCategory(image, value)}
                                options={IMAGE_CATEGORIES.map((category) => ({
                                  value: category.value,
                                  label: category.label,
                                }))}
                                className="w-full"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-1.5 text-[10px] text-[#5c718a]">
                      <Camera className="h-3 w-3" />
                      Screenshots are stored in the local data folder and included in backups.
                    </div>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(event) => {
                        const files = Array.from(event.target.files ?? []);
                        void addFiles(files);
                        event.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </DialogBody>

              <DialogFooter className="justify-between">
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await saveTrade({
                        id: detail.id,
                        accountId: detail.accountId,
                        symbol: detail.symbol,
                        direction: detail.direction,
                        quantity: detail.quantity,
                        entryPrice: detail.entryPrice,
                        exitPrice: detail.exitPrice,
                        entryTime: detail.entryTime,
                        exitTime: detail.exitTime,
                        stopLoss: detail.stopLoss,
                        takeProfit: detail.takeProfit,
                        fees: detail.fees,
                        brokerPnl: detail.brokerPnl,
                        pnlOverride: detail.pnlOverride,
                        strategyId: detail.strategyId,
                        session: detail.session,
                        setupQuality: detail.setupQuality,
                        grade: detail.grade,
                        emotion: detail.emotion,
                        mistakes: detail.mistakes,
                        lessons: detail.lessons,
                        tags: detail.tags,
                        notes: detail.notes,
                        reviewed: !detail.reviewed,
                      });
                      setDetail({ ...detail, reviewed: !detail.reviewed });
                      toast({ title: detail.reviewed ? 'Marked unreviewed' : 'Trade reviewed', tone: 'success' });
                    }}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    {detail.reviewed ? 'Mark unreviewed' : 'Mark reviewed'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        const copy = await duplicateTrade(detail.id);
                        toast({ title: 'Trade duplicated', tone: 'success' });
                        closeTradeDetail();
                        setTimeout(() => openTradeDetail(copy.id), 100);
                      } catch (copyError) {
                        toast({ title: 'Could not duplicate', description: friendlyError(copyError), tone: 'error' });
                      }
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[#f87171] hover:bg-[#2A1416] hover:text-[#F87171]"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      closeTradeDetail();
                      openTradeForm(detail);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button size="sm" variant="primary" onClick={closeTradeDetail}>
                    Done
                  </Button>
                </div>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {detail && viewerIndex != null ? (
        <ImageViewer
          images={detail.images}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onOpenTrade={(id) => {
            closeTradeDetail();
            setTimeout(() => openTradeDetail(id), 80);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this trade?"
        description="The trade, its notes and all attached screenshots will be permanently removed from this journal. This cannot be undone."
        confirmLabel="Delete trade"
        onConfirm={async () => {
          if (!detail) return;
          try {
            await deleteTrade(detail.id);
            setConfirmDelete(false);
            closeTradeDetail();
            toast({ title: 'Trade deleted', tone: 'success' });
          } catch (deleteError) {
            toast({ title: 'Could not delete trade', description: friendlyError(deleteError), tone: 'error' });
          }
        }}
      />
    </>
  );
}
