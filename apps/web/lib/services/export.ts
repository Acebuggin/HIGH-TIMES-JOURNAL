import 'server-only';
import { createHash } from 'node:crypto';
import { asc, desc, eq } from 'drizzle-orm';
import {
  importBatches,
  instruments,
  notebookEntries,
  reviews,
  strategies,
  subscriptions,
  supportMessages,
  tradeImages,
  trades,
  tradingAccounts,
  users,
} from '@htt/db/schema';
import { db, withTenant } from '@/lib/db';
import { readImage } from '@/lib/storage';
import { zipStream, type ZipEntry } from '@/lib/zip';

export const EXPORT_ARCHIVE_ROOT = 'high-times-tradings-export';

export type DataExport = Awaited<ReturnType<typeof buildDataExport>>;

type ArchiveScreenshot = DataExport['screenshots'][number] & {
  file: string | null;
  sha256: string | null;
  included: boolean;
  missingReason?: string;
};

/**
 * Builds a portable archive of every record the customer owns.
 *
 * Deliberately excluded: password hashes, MFA secrets/recovery codes, session
 * tokens, provider secrets and signed attachment URLs (which expire). Screenshot
 * metadata is included here; buildDataExportArchive bundles the image bytes too.
 */
export async function buildDataExport(userId: string) {
  await db();
  const [profileRows, subscriptionRows, accountRows, instrumentRows, strategyRows, tradeRows, reviewRows, noteRows, batchRows, imageRows, supportRows] =
    await withTenant(userId, (dbc) =>
      Promise.all([
        dbc
          .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            timezone: users.timezone,
            currency: users.currency,
            sessionStart: users.sessionStart,
            sessionEnd: users.sessionEnd,
            emailVerifiedAt: users.emailVerifiedAt,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1),
        dbc
          .select({
            plan: subscriptions.plan,
            status: subscriptions.status,
            currentPeriodStart: subscriptions.currentPeriodStart,
            currentPeriodEnd: subscriptions.currentPeriodEnd,
            cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
            trialEndsAt: subscriptions.trialEndsAt,
            createdAt: subscriptions.createdAt,
          })
          .from(subscriptions)
          .where(eq(subscriptions.userId, userId))
          .limit(1),
        dbc.select().from(tradingAccounts).where(eq(tradingAccounts.userId, userId)).orderBy(asc(tradingAccounts.createdAt)),
        dbc.select().from(instruments).where(eq(instruments.userId, userId)).orderBy(asc(instruments.symbol)),
        dbc.select().from(strategies).where(eq(strategies.userId, userId)).orderBy(asc(strategies.createdAt)),
        dbc.select().from(trades).where(eq(trades.userId, userId)).orderBy(asc(trades.exitTime)),
        dbc.select().from(reviews).where(eq(reviews.userId, userId)).orderBy(asc(reviews.date)),
        dbc.select().from(notebookEntries).where(eq(notebookEntries.userId, userId)).orderBy(asc(notebookEntries.createdAt)),
        dbc.select().from(importBatches).where(eq(importBatches.userId, userId)).orderBy(asc(importBatches.createdAt)),
        dbc
          .select({
            id: tradeImages.id,
            tradeId: tradeImages.tradeId,
            caption: tradeImages.caption,
            category: tradeImages.category,
            sortOrder: tradeImages.sortOrder,
            byteSize: tradeImages.byteSize,
            contentType: tradeImages.contentType,
            width: tradeImages.width,
            height: tradeImages.height,
            createdAt: tradeImages.createdAt,
          })
          .from(tradeImages)
          .where(eq(tradeImages.userId, userId))
          .orderBy(asc(tradeImages.createdAt)),
        dbc
          .select()
          .from(supportMessages)
          .where(eq(supportMessages.userId, userId))
          .orderBy(desc(supportMessages.createdAt)),
      ])
    );

  const profile = profileRows[0];
  if (!profile) throw new Error('Account not found.');

  return {
    format: 'high-times-tradings-export',
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    profile,
    subscription: subscriptionRows[0] ?? null,
    tradingAccounts: accountRows,
    instruments: instrumentRows,
    strategies: strategyRows,
    trades: tradeRows,
    reviews: reviewRows,
    notebookEntries: noteRows,
    importBatches: batchRows,
    screenshots: imageRows,
    supportMessages: supportRows,
    notes: {
      screenshotsAreBinary: false,
      message:
        'This JSON includes screenshot metadata only. Use the archive export to download the private image files.',
    },
  };
}

function extensionFor(contentType: string, key: string): string {
  const fromKey = (key.split('.').pop() ?? '').toLowerCase();
  if (['webp', 'png', 'jpg', 'jpeg', 'avif'].includes(fromKey)) return fromKey;
  const fromType: Record<string, string> = {
    'image/webp': 'webp',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/avif': 'avif',
  };
  return fromType[contentType] ?? 'bin';
}

function archiveReadme(input: {
  generatedAt: string;
  screenshotsIncluded: number;
  screenshotsMissing: number;
  screenshotBytes: number;
}): string {
  return [
    'HIGH TIMES TRADINGS data export',
    `Generated: ${input.generatedAt}`,
    '',
    'Contents:',
    `- ${EXPORT_ARCHIVE_ROOT}/manifest.json — all journal records and screenshot metadata`,
    `- ${EXPORT_ARCHIVE_ROOT}/screenshots/ — private image files, grouped by trade`,
    '',
    `Screenshots included: ${input.screenshotsIncluded}`,
    `Screenshots missing: ${input.screenshotsMissing}`,
    `Screenshot bytes: ${input.screenshotBytes}`,
    '',
    'No public or permanent links are stored in this archive. The image files',
    'are private copies inside the ZIP; they do not resolve to an internet URL.',
    'The manifest records a relative file path and SHA-256 for each included file.',
    '',
  ].join('\n');
}

/**
 * Streams a portable ZIP containing the complete JSON export plus the private
 * screenshot bytes. It never creates or embeds a signed/public URL and never
 * reads an object whose storage key is outside the requesting tenant's prefix.
 */
export async function buildDataExportArchive(userId: string) {
  const data = await buildDataExport(userId);
  const keyRows = await withTenant(userId, (dbc) =>
    dbc
      .select({ id: tradeImages.id, storageKey: tradeImages.storageKey })
      .from(tradeImages)
      .where(eq(tradeImages.userId, userId))
  );
  const keys = new Map(keyRows.map((row) => [row.id, row.storageKey]));

  const screenshots: ArchiveScreenshot[] = data.screenshots.map((image) => ({
    ...image,
    file: null,
    sha256: null,
    included: false,
  }));

  async function* entries(): AsyncGenerator<ZipEntry> {
    const includedByKey = new Map<string, { file: string; sha256: string; byteSize: number }>();
    let included = 0;
    let missing = 0;
    let screenshotBytes = 0;

    for (const image of screenshots) {
      const key = keys.get(image.id);
      if (!key) {
        image.missingReason = 'missing-row';
        missing += 1;
        continue;
      }
      if (!key.startsWith(`${userId}/`)) {
        // Defensive boundary: never read a key that could belong to another tenant.
        image.missingReason = 'owner-mismatch';
        missing += 1;
        continue;
      }

      const prior = includedByKey.get(key);
      if (prior) {
        image.file = prior.file;
        image.sha256 = prior.sha256;
        image.byteSize = prior.byteSize;
        image.included = true;
        continue;
      }

      let object: Awaited<ReturnType<typeof readImage>> = null;
      try {
        object = await readImage(key);
      } catch {
        object = null;
      }
      if (!object) {
        image.missingReason = 'object-not-found';
        missing += 1;
        continue;
      }

      const file = `screenshots/${image.tradeId}/${image.id}.${extensionFor(image.contentType, key)}`;
      const sha256 = createHash('sha256').update(object.body).digest('hex');
      includedByKey.set(key, { file, sha256, byteSize: object.body.byteLength });
      image.file = file;
      image.sha256 = sha256;
      image.byteSize = object.body.byteLength;
      image.included = true;
      included += 1;
      screenshotBytes += object.body.byteLength;

      yield { name: `${EXPORT_ARCHIVE_ROOT}/${file}`, data: object.body };
    }

    const manifest = {
      ...data,
      formatVersion: 2,
      screenshots,
      notes: {
        screenshotsAreBinary: true,
        message:
          'Screenshot files are included under screenshots/; the manifest stores relative paths and SHA-256 hashes, not signed or public URLs.',
      },
      archive: {
        format: 'zip',
        root: EXPORT_ARCHIVE_ROOT,
        manifest: `${EXPORT_ARCHIVE_ROOT}/manifest.json`,
        screenshotsIncluded: included,
        screenshotsMissing: missing,
        screenshotBytes,
      },
    };

    yield {
      name: `${EXPORT_ARCHIVE_ROOT}/README.txt`,
      data: Buffer.from(
        archiveReadme({
          generatedAt: data.generatedAt,
          screenshotsIncluded: included,
          screenshotsMissing: missing,
          screenshotBytes,
        }),
        'utf8'
      ),
    };
    yield {
      name: `${EXPORT_ARCHIVE_ROOT}/manifest.json`,
      data: Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'),
    };
  }

  const date = new Date().toISOString().slice(0, 10);
  return {
    stream: zipStream(entries()),
    filename: `high-times-tradings-archive-${date}.zip`,
    screenshotCount: data.screenshots.length,
  };
}

export type DataExportArchive = Awaited<ReturnType<typeof buildDataExportArchive>>;
