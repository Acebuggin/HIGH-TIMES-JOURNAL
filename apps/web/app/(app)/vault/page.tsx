import type { Metadata } from 'next';
import { Camera } from 'lucide-react';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { Gallery } from '@/components/terminal/gallery';
import { requireUser } from '@/lib/auth/session';
import { listAllImages, storageUsage } from '@/lib/services/images';
import { listTrades } from '@/lib/services/trades';
import { bytes, formatDate } from '@/lib/utils';
import { getEntitlement } from '@/lib/entitlement';
import { Notice } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Trade Vault' };

export default async function VaultPage() {
  const user = await requireUser();
  const [images, trades, usage, entitlement] = await Promise.all([
    listAllImages(user.id, 300),
    listTrades(user.id, { limit: 20000 }),
    storageUsage(user.id),
    getEntitlement(user),
  ]);

  const tradeMap = new Map(trades.map((trade) => [trade.id, trade]));
  const items = images.map((image) => {
    const trade = tradeMap.get(image.tradeId);
    return {
      id: image.id,
      url: image.url,
      thumbUrl: image.thumbUrl,
      caption: image.caption,
      category: image.category,
      symbol: trade?.symbol ?? '—',
      tradeId: image.tradeId,
      date: trade?.exitTime ?? image.createdAt,
    };
  });

  const percentUsed = usage.allowanceBytes > 0 ? usage.usedBytes / usage.allowanceBytes : 0;

  return (
    <div>
      <PageHeader
        title="Trade Vault"
        description={`${items.length} screenshot${items.length === 1 ? '' : 's'} across ${new Set(items.map((item) => item.tradeId)).size} trades`}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="text-[9.5px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">Storage used</p>
          <p className="mt-1.5 text-lg font-semibold text-white">{bytes(usage.usedBytes)}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-[color:var(--color-blue-500)]"
              style={{ width: `${Math.min(100, percentUsed * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[color:var(--color-muted-dim)]">of {bytes(usage.allowanceBytes)} allowance</p>
        </div>
        <div className="surface p-4">
          <p className="text-[9.5px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">Oldest</p>
          <p className="mt-1.5 text-lg font-semibold text-white">
            {items.length ? formatDate(items[0]!.date, user.timezone) : '—'}
          </p>
        </div>
        <div className="surface p-4">
          <p className="text-[9.5px] uppercase tracking-[0.14em] text-[color:var(--color-muted-dim)]">Newest</p>
          <p className="mt-1.5 text-lg font-semibold text-white">
            {items.length ? formatDate(items[items.length - 1]!.date, user.timezone) : '—'}
          </p>
        </div>
      </div>

      {!entitlement.active ? (
        <div className="mb-4">
          <Notice tone="warn">Read-only mode: existing screenshots remain viewable, new uploads are paused.</Notice>
        </div>
      ) : null}

      <Panel title="All screenshots" description="Private files served through short-lived signed links.">
        <Gallery items={items} />
      </Panel>

      <p className="mt-4 flex items-center gap-2 text-[11px] text-[color:var(--color-muted-dim)]">
        <Camera size={13} /> Attach screenshots from any trade page. Images are validated server-side and stored outside
        the public web root.
      </p>
    </div>
  );
}
