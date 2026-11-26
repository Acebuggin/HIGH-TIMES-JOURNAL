import * as React from 'react';
import { Camera, Images, Search } from 'lucide-react';
import { useJournal } from '@/app/JournalProvider';
import { PageHeader, Panel, PanelHeader, EmptyState } from '@/components/common/page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ImageViewer } from '@/components/common/ImageViewer';
import { getApi } from '@/lib/api';
import { IMAGE_CATEGORIES } from '@/shared/instruments';
import type { TradeImage } from '@/shared/types';
import { cn, formatDate, signedMoney } from '@/lib/utils';
import { tradingDayInTz } from '@/shared/analytics';

export function Vault() {
  const { trades, settings, openTradeDetail } = useJournal();
  const [images, setImages] = React.useState<TradeImage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [category, setCategory] = React.useState('all');
  const [symbol, setSymbol] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [viewerIndex, setViewerIndex] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const api = await getApi();
        const list = await api.listImages();
        if (active) setImages(list);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [trades.length]);

  const symbols = React.useMemo(
    () => Array.from(new Set(images.map((image) => image.symbol).filter(Boolean))) as string[],
    [images]
  );

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return images.filter((image) => {
      if (category !== 'all' && image.category !== category) return false;
      if (symbol !== 'all' && image.symbol !== symbol) return false;
      if (query) {
        const haystack = [image.caption, image.category, image.symbol, image.tradeId].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [images, category, symbol, search]);

  const groups = React.useMemo(() => {
    const map = new Map<string, TradeImage[]>();
    for (const image of filtered) {
      if (!image.exitTime) continue;
      const key = tradingDayInTz(image.exitTime, settings.timezone, settings.sessionEnd);
      const list = map.get(key) ?? [];
      list.push(image);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered, settings.timezone, settings.sessionEnd]);

  const totalScreenshots = images.length;

  return (
    <div className="page-enter">
      <PageHeader
        title="Trade Vault"
        subtitle="Every chart screenshot, organized by trade and session. Zoom, pan and step through with the keyboard."
        actions={<Badge tone="outline">{totalScreenshots} screenshots</Badge>}
      />

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-3.5 py-2.5">
          <div className="relative min-w-[190px] flex-1 sm:max-w-[280px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5b708a]" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search captions, symbols…"
              className="h-8 pl-8 text-[11.5px]"
            />
          </div>
          <Select
            compact
            className="w-[160px]"
            value={category}
            onValueChange={setCategory}
            options={[{ value: 'all', label: 'All categories' }, ...IMAGE_CATEGORIES.map((entry) => ({ value: entry.value, label: entry.label }))]}
          />
          <Select
            compact
            className="w-[130px]"
            value={symbol}
            onValueChange={setSymbol}
            options={[{ value: 'all', label: 'All instruments' }, ...symbols.map((entry) => ({ value: entry, label: entry }))]}
          />
          <span className="ml-auto text-[10px] text-[#71717A]">
            {filtered.length} of {images.length}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="skeleton h-[150px] rounded-[9px]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Images className="h-4 w-4" />}
            title={images.length === 0 ? 'No screenshots yet' : 'No screenshots match these filters'}
            description={
              images.length === 0
                ? 'Open a trade and attach charts from the clipboard, file browser or drag and drop. The original file is preserved.'
                : 'Try a different category or instrument, or clear the search.'
            }
          />
        ) : (
          <div className="px-3 pb-4">
            {groups.map(([date, list]) => (
              <div key={date} className="mt-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#71717A]">
                    {formatDate(`${date}T12:00:00`, settings.timezone, 'EEEE, MMM d, yyyy')}
                  </span>
                  <span className="h-px flex-1 bg-[#1B2029]" />
                  <span className="text-[9.5px] text-[#71717A]">{list.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                  {list.map((image) => {
                    const globalIndex = filtered.findIndex((entry) => entry.id === image.id);
                    return (
                      <button
                        key={image.id}
                        type="button"
                        onClick={() => setViewerIndex(globalIndex)}
                        className="group overflow-hidden rounded-[9px] border border-[#213148] bg-[#0E1118] text-left transition-colors hover:border-[#33507a]"
                      >
                        <div className="relative aspect-[16/10] overflow-hidden">
                          <img
                            src={image.thumbUrl}
                            alt={image.caption || 'Trade screenshot'}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#050a12]/90 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                            <span className="text-[9px] uppercase tracking-[0.06em] text-[#F8FAFC]">{image.category}</span>
                            <Camera className="h-3 w-3 text-[#F8FAFC]" />
                          </div>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-[10.5px] text-[#bbcde0]">{image.caption || 'Untitled screenshot'}</p>
                            <p className="text-[9px] text-[#71717A]">
                              <span className="font-mono">{image.symbol ?? '—'}</span> · {image.category}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'num shrink-0 text-[10px]',
                              (image.netPnl ?? 0) >= 0 ? 'text-[#72C784]' : 'text-[#f87171]'
                            )}
                          >
                            {image.netPnl == null ? '' : signedMoney(image.netPnl, settings.currency)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {viewerIndex != null && filtered[viewerIndex] ? (
        <ImageViewer
          images={filtered}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onOpenTrade={openTradeDetail}
        />
      ) : null}
    </div>
  );
}
