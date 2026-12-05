import 'server-only';
import { and, desc, eq, sql } from 'drizzle-orm';
import { tradeImages, trades, users } from '@htt/db/schema';
import type { ImageCategory, TradeImage } from '@htt/engine';
import { db, withTenant } from '@/lib/db';
import { deleteImage, MAX_IMAGE_BYTES, putImage, signedFileUrl } from '@/lib/storage';
import { audit } from '@/lib/audit';

export function toImage(row: typeof tradeImages.$inferSelect): TradeImage {
  return {
    id: row.id,
    tradeId: row.tradeId,
    url: signedFileUrl(row.storageKey, 600),
    thumbUrl: signedFileUrl(row.thumbKey ?? row.storageKey, 600),
    caption: row.caption,
    category: row.category as ImageCategory,
    sortOrder: row.sortOrder,
    width: row.width,
    height: row.height,
    byteSize: row.byteSize,
    contentType: row.contentType,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function storageUsage(userId: string): Promise<{ usedBytes: number; allowanceBytes: number }> {
  await db();
  return withTenant(userId, async (dbc) => {
    const [used, allowance] = await Promise.all([
      dbc
        .select({ bytes: sql<number>`coalesce(sum(${tradeImages.byteSize}), 0)::double precision` })
        .from(tradeImages)
        .where(eq(tradeImages.userId, userId)),
      dbc
        .select({ bytes: users.storageAllowanceBytes })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
    ]);
    return {
      usedBytes: used[0]?.bytes ?? 0,
      allowanceBytes: allowance[0]?.bytes ?? 2 * 1024 * 1024 * 1024,
    };
  });
}

export interface AddImageInput {
  tradeId: string;
  caption?: string;
  category?: ImageCategory;
  width?: number | null;
  height?: number | null;
  thumbData?: Buffer;
}

export async function addTradeImage(
  userId: string,
  data: Buffer,
  input: AddImageInput
): Promise<TradeImage> {
  await db();
  const trade = await withTenant(userId, (dbc) =>
    dbc
      .select({ id: trades.id })
      .from(trades)
      .where(and(eq(trades.userId, userId), eq(trades.id, input.tradeId)))
      .limit(1)
  );
  if (!trade[0]) throw new Error('Trade not found.');

  const usage = await storageUsage(userId);
  if (usage.usedBytes + data.byteLength > usage.allowanceBytes) {
    throw new Error('Storage allowance reached. Remove unused screenshots or contact support.');
  }

  const stored = await putImage(userId, data);
  const thumbStored =
    input.thumbData && input.thumbData.byteLength > 0 && input.thumbData.byteLength <= MAX_IMAGE_BYTES
      ? await putImage(userId, input.thumbData)
      : null;
  const thumbKey = thumbStored ? thumbStored.key : stored.key;

  const rows = await withTenant(userId, async (dbc) => {
    const order = await dbc
      .select({ max: sql<number>`coalesce(max(${tradeImages.sortOrder}), -1)::int` })
      .from(tradeImages)
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.tradeId, input.tradeId)));

    return dbc
      .insert(tradeImages)
      .values({
        userId,
        tradeId: input.tradeId,
        storageKey: stored.key,
        thumbKey,
        caption: (input.caption ?? '').slice(0, 280),
        category: input.category ?? 'other',
        sortOrder: (order[0]?.max ?? -1) + 1,
        byteSize: stored.byteSize,
        contentType: stored.contentType,
        width: input.width ?? null,
        height: input.height ?? null,
      })
      .returning();
  });

  await audit({
    actorId: userId,
    actorRole: 'customer',
    action: 'attachment.upload',
    targetType: 'trade',
    targetId: input.tradeId,
    metadata: { bytes: stored.byteSize },
  });
  return toImage(rows[0]!);
}

export async function listTradeImages(userId: string, tradeId: string): Promise<TradeImage[]> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(tradeImages)
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.tradeId, tradeId)))
      .orderBy(tradeImages.sortOrder)
  );
  return rows.map(toImage);
}

export async function listAllImages(
  userId: string,
  options: number | { limit?: number; offset?: number } = 240
): Promise<TradeImage[]> {
  const limit = typeof options === 'number' ? options : (options.limit ?? 240);
  const offset = typeof options === 'number' ? 0 : (options.offset ?? 0);
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select()
      .from(tradeImages)
      .where(eq(tradeImages.userId, userId))
      .orderBy(desc(tradeImages.createdAt))
      .limit(limit)
      .offset(offset)
  );
  return rows.map(toImage);
}

export async function countAllImages(userId: string): Promise<number> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .select({ count: sql<number>`count(*)::int` })
      .from(tradeImages)
      .where(eq(tradeImages.userId, userId))
  );
  return rows[0]?.count ?? 0;
}

export async function updateImage(
  userId: string,
  id: string,
  patch: { caption?: string; category?: ImageCategory; sortOrder?: number }
): Promise<TradeImage> {
  await db();
  const rows = await withTenant(userId, (dbc) =>
    dbc
      .update(tradeImages)
      .set({
        caption: patch.caption?.slice(0, 280),
        category: patch.category,
        sortOrder: patch.sortOrder,
      })
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.id, id)))
      .returning()
  );
  if (!rows[0]) throw new Error('Screenshot not found.');
  return toImage(rows[0]);
}

export async function removeImage(userId: string, id: string): Promise<void> {
  await db();
  const removed = await withTenant(userId, async (dbc) => {
    const rows = await dbc
      .select({ storageKey: tradeImages.storageKey, thumbKey: tradeImages.thumbKey })
      .from(tradeImages)
      .where(and(eq(tradeImages.userId, userId), eq(tradeImages.id, id)))
      .limit(1);
    if (!rows[0]) return null;
    await dbc.delete(tradeImages).where(and(eq(tradeImages.userId, userId), eq(tradeImages.id, id)));
    return rows[0];
  });
  if (!removed) return;
  await deleteImage(removed.storageKey);
  if (removed.thumbKey && removed.thumbKey !== removed.storageKey) {
    await deleteImage(removed.thumbKey);
  }
}
