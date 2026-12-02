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

const VAULT_LIMIT = 300;

export default async function VaultPage() {
  const user = await requireUser();
  const [images, trades, usage, entitlement] = await Promise.all([
    listAllImages(user.id, VAULT_LIMIT),
    listTrades(user.id, { limit: 20000 }),
    storageUsage(user.id),
    getEntitlement(user),
  ]);

  const tradeMap = new Map(trades.map((trade) => [trade.id, trade]));
  const items = images
    .map((image) => {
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
        sortOrder: image.sortOrder,
        createdAt: image.createdAt,
      };
    })
    // Keep each trade's screenshots together so the stored sort order is what
    // the grid (and the trade page) actually shows.
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.tradeId.localeCompare(b.tradeId) ||
        a.sortOrder - b.sortOrder ||
        b.createdAt.localeCompare(a.createdAt)
    );

  const percentUsed = usage.allowanceBytes > 0 ? usage.usedBytes / usage.allowanceBytes : 0;
  const newest = items[0];
  const oldest = items[items.length - 1];
  const capped = items.length >= VAULT_LIMIT;

  return (
    <div>
      <PageHeader
        title="Trade Vault"
        description={`${items.length}${capped ? ' most recent' : ''} screenshot${items.length === 1 ? '' : 's'} across ${
          new Set(items.map((item) => item.tradeId)).size
        } trades. Private files, short-lived signed links.`}
      />

      <div className="mb-3 grid gap-px overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-line)] sm:grid-cols-[1.5fr_1fr_1fr]">
        <div className="bg-[color:var(--color-panel)] p-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[10px] uppercase tracking-[0.11em] text-[color:var(--color-muted-dim)]">Storage used</p>
            <p className="font-mono text-[12px] text-white">{bytes(usage.usedBytes)}</p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-[color:var(--color-blue-500)]"
              style={{ width: `${Math.min(100, percentUsed * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[color:var(--color-muted-dim)]">
            of {bytes(usage.allowanceBytes)} allowance
          </p>
        </div>
        <div className="bg-[color:var(--color-panel)] p-3.5">
          <p className="text-[10px] uppercase tracking-[0.11em] text-[color:var(--color-muted-dim)]">Newest</p>
          <p className="mt-1.5 text-[15px] font-medium text-white">
            {newest ? formatDate(newest.date, user.timezone) : '—'}
          </p>
        </div>
        <div className="bg-[color:var(--color-panel)] p-3.5">
          <p className="text-[10px] uppercase tracking-[0.11em] text-[color:var(--color-muted-dim)]">
            Oldest shown
          </p>
          <p className="mt-1.5 text-[15px] font-medium text-white">
            {oldest ? formatDate(oldest.date, user.timezone) : '—'}
          </p>
        </div>
      </div>

      {!entitlement.active ? (
        <div className="mb-3">
          <Notice tone="warn">
            Read-only mode: existing screenshots remain viewable; captions, ordering and uploads are paused.
          </Notice>
        </div>
      ) : null}

      <Panel
        title="Screenshots"
        description={
          capped
            ? `Showing the newest ${VAULT_LIMIT} files. Older files remain attached to their trades.`
            : 'Open any image for the full-size viewer. Screenshots stay grouped by trade; captions and within-trade order can be edited from here.'
        }
        actions={<Camera size={15} className="text-[color:var(--color-muted-dim)]" />}
      >
        <Gallery items={items} timezone={user.timezone} canEdit={entitlement.active} />
      </Panel>

      <p className="mt-3 flex items-center gap-2 text-[10.5px] text-[color:var(--color-muted-dim)]">
        <Camera size={12} /> Attach screenshots from any trade page. Images are validated server-side and stored
        outside the public web root.
      </p>
    </div>
  );
}
