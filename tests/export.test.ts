import { createHash, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { readZipEntries } from './zip';

process.env.PGLITE_DATA_DIR = path.join(tmpdir(), `htt-export-test-${randomUUID()}`);
process.env.UPLOAD_DIR = path.join(tmpdir(), `htt-export-uploads-${randomUUID()}`);
process.env.NODE_ENV = 'test';

let dbModule: typeof import('@htt/db');
let accounts: typeof import('@/lib/services/accounts');
let trades: typeof import('@/lib/services/trades');
let images: typeof import('@/lib/services/images');
let reviews: typeof import('@/lib/services/reviews');
let notes: typeof import('@/lib/services/notes');
let exportService: typeof import('@/lib/services/export');

let ownerId = '';
let otherId = '';
let ownerTradeId = '';
let otherTradeId = '';
let ownerPng: Buffer;
let otherPng: Buffer;

async function createUser(label: string) {
  const rows = await dbModule
    .getSystemDb()
    .insert(dbModule.schema.users)
    .values({ email: `${label}-${randomUUID().slice(0, 8)}@example.test`, passwordHash: 'scrypt$16384$8$1$AA$AA' })
    .returning({ id: dbModule.schema.users.id });
  return rows[0]!.id;
}

beforeAll(async () => {
  dbModule = await import('@htt/db');
  accounts = await import('@/lib/services/accounts');
  trades = await import('@/lib/services/trades');
  images = await import('@/lib/services/images');
  reviews = await import('@/lib/services/reviews');
  notes = await import('@/lib/services/notes');
  exportService = await import('@/lib/services/export');

  await dbModule.ensureSchema();
  ownerId = await createUser('export-owner');
  otherId = await createUser('export-other');

  const ownerAccount = await accounts.saveAccount(ownerId, { name: 'Owner account' });
  const otherAccount = await accounts.saveAccount(otherId, { name: 'Other account' });

  const ownerTrade = await trades.createTrade(ownerId, {
    accountId: ownerAccount.id,
    symbol: 'NQ',
    direction: 'long',
    quantity: 1,
    entryPrice: 18000,
    exitPrice: 18020,
    entryTime: '2026-04-01T14:30:00.000Z',
    exitTime: '2026-04-01T15:00:00.000Z',
    notes: 'owner-only note',
  });
  ownerTradeId = ownerTrade.id;

  const otherTrade = await trades.createTrade(otherId, {
    accountId: otherAccount.id,
    symbol: 'ES',
    direction: 'short',
    quantity: 1,
    entryPrice: 5000,
    exitPrice: 4990,
    entryTime: '2026-04-01T14:30:00.000Z',
    exitTime: '2026-04-01T15:00:00.000Z',
    notes: 'other-customer secret',
  });
  otherTradeId = otherTrade.id;

  await reviews.saveReview(ownerId, {
    date: '2026-04-01',
    scope: 'daily',
    wentWell: 'followed the plan',
    planAdherence: 5,
  });
  await notes.saveNote(ownerId, { title: 'Plan', body: 'Only take A+ setups', tags: ['process'] });

  ownerPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  );
  otherPng = Buffer.concat([
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    ),
    Buffer.from('other-tenant-bytes'),
  ]);
  await images.addTradeImage(ownerId, ownerPng, { tradeId: ownerTradeId, caption: 'entry chart' });
  await images.addTradeImage(otherId, otherPng, { tradeId: otherTradeId, caption: 'other chart' });
});

type ArchiveManifest = {
  formatVersion: number;
  screenshots: Array<{
    id: string;
    tradeId: string;
    caption: string | null;
    file: string | null;
    sha256: string | null;
    byteSize: number;
    included: boolean;
    missingReason?: string;
  }>;
  archive: {
    format: string;
    root: string;
    manifest: string;
    screenshotsIncluded: number;
    screenshotsMissing: number;
    screenshotBytes: number;
  };
};

async function readArchive(userId: string) {
  const archive = await exportService.buildDataExportArchive(userId);
  const bytes = Buffer.from(await new Response(archive.stream).arrayBuffer());
  const entries = readZipEntries(bytes);
  const manifestEntry = entries.get(`${exportService.EXPORT_ARCHIVE_ROOT}/manifest.json`);
  if (!manifestEntry) throw new Error('Archive manifest is missing.');
  return {
    archive,
    bytes,
    entries,
    manifest: JSON.parse(manifestEntry.data.toString('utf8')) as ArchiveManifest,
  };
}

describe('comprehensive data export', () => {
  it('includes every owned record and excludes credentials', async () => {
    const data = await exportService.buildDataExport(ownerId);

    expect(data.profile.email).toContain('export-owner');
    expect(data.tradingAccounts).toHaveLength(1);
    expect(data.trades).toHaveLength(1);
    expect(data.trades[0]!.notes).toBe('owner-only note');
    expect(data.reviews).toHaveLength(1);
    expect(data.notebookEntries).toHaveLength(1);
    expect(data.screenshots).toHaveLength(1);
    expect(data.screenshots[0]!.caption).toBe('entry chart');
    expect(data.subscription).toBeNull();

    const serialized = JSON.stringify(data);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('mfaSecret');
    expect(serialized).not.toContain('other-customer secret');
  });

  it('never includes another tenant’s rows', async () => {
    const data = await exportService.buildDataExport(otherId);
    expect(data.trades).toHaveLength(1);
    expect(data.trades[0]!.symbol).toBe('ES');
    expect(JSON.stringify(data)).not.toContain('owner-only note');
    expect(data.screenshots).toHaveLength(1);
    expect(data.screenshots[0]!.caption).toBe('other chart');
  });

  it('serializes dates safely to JSON', async () => {
    const data = await exportService.buildDataExport(ownerId);
    const decoded = JSON.parse(JSON.stringify(data)) as { generatedAt: string; trades: { exitTime: string }[] };
    expect(decoded.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(decoded.trades[0]!.exitTime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe('portable archive export', () => {
  it('includes every owned screenshot byte and a matching relative manifest entry', async () => {
    const { archive, entries, manifest } = await readArchive(ownerId);

    expect(archive.screenshotCount).toBe(1);
    expect(manifest.formatVersion).toBe(2);
    expect(manifest.archive).toMatchObject({
      format: 'zip',
      root: exportService.EXPORT_ARCHIVE_ROOT,
      manifest: `${exportService.EXPORT_ARCHIVE_ROOT}/manifest.json`,
      screenshotsIncluded: 1,
      screenshotsMissing: 0,
      screenshotBytes: ownerPng.byteLength,
    });
    expect(manifest.screenshots).toHaveLength(1);

    const screenshot = manifest.screenshots[0]!;
    expect(screenshot).toMatchObject({
      tradeId: ownerTradeId,
      caption: 'entry chart',
      included: true,
      byteSize: ownerPng.byteLength,
    });
    expect(screenshot.file).toMatch(new RegExp(`^screenshots/${ownerTradeId}/[0-9a-f-]+\\.png$`, 'i'));
    expect(screenshot.sha256).toBe(createHash('sha256').update(ownerPng).digest('hex'));

    const stored = entries.get(`${exportService.EXPORT_ARCHIVE_ROOT}/${screenshot.file}`);
    expect(stored).toBeDefined();
    expect(stored!.data.equals(ownerPng)).toBe(true);
    expect(entries.has(`${exportService.EXPORT_ARCHIVE_ROOT}/README.txt`)).toBe(true);
    expect(entries.has(`${exportService.EXPORT_ARCHIVE_ROOT}/manifest.json`)).toBe(true);
  });

  it('does not include another tenant’s screenshots or storage references', async () => {
    const owner = await readArchive(ownerId);
    const other = await readArchive(otherId);
    const ownerManifest = JSON.stringify(owner.manifest);
    const otherManifest = JSON.stringify(other.manifest);

    expect(owner.manifest.screenshots.every((image) => image.tradeId === ownerTradeId)).toBe(true);
    expect(other.manifest.screenshots.every((image) => image.tradeId === otherTradeId)).toBe(true);
    expect(ownerManifest).not.toContain('other chart');
    expect(otherManifest).not.toContain('entry chart');
    expect(owner.bytes.includes(Buffer.from('other-tenant-bytes'))).toBe(false);
    expect(other.bytes.includes(Buffer.from('other-tenant-bytes'))).toBe(true);

    for (const manifest of [ownerManifest, otherManifest]) {
      expect(manifest).not.toContain('/api/files/');
      expect(manifest).not.toContain('storageKey');
      expect(manifest).not.toContain('https://');
      expect(manifest).not.toContain('http://');
      expect(manifest).not.toContain('X-Amz-Signature');
    }
  });
});
