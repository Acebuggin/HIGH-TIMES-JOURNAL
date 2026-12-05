#!/usr/bin/env node
/**
 * Isolated local Disaster Recovery (DR) & backup-archive verification drill.
 *
 * Uses disposable PGLITE_DATA_DIR and UPLOAD_DIR in os.tmpdir() (never .data/).
 * Creates 2 synthetic tenants with accounts, trades, and private images
 * (including distinct thumbData), exports user1 via buildDataExportArchive,
 * verifies every SHA-256 checksum, byte length, and netPnl sum inside the ZIP
 * using tests/zip.ts (readZipEntries), and asserts zero cross-tenant leakage.
 *
 * Usage:
 *   node --conditions=react-server --import tsx scripts/local-dr-drill.mjs
 */

import { createHash, randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const runId = randomUUID();
const tempRoot = path.join(os.tmpdir(), `htt-dr-drill-${runId}`);
const tempDbDir = path.join(tempRoot, 'pg');
const tempUploadDir = path.join(tempRoot, 'uploads');

// Force isolated disposable local PGlite + upload directory
delete process.env.DATABASE_URL;
delete process.env.HTT_DATABASE_URL;
process.env.PGLITE_DATA_DIR = tempDbDir;
process.env.UPLOAD_DIR = tempUploadDir;
process.env.NODE_ENV = 'test';

const { ensureSchema, getDb, closeDb, schema } = await import('@htt/db');
const { saveAccount } = await import('../apps/web/lib/services/accounts.ts');
const { createTrade } = await import('../apps/web/lib/services/trades.ts');
const { addTradeImage } = await import('../apps/web/lib/services/images.ts');
const { buildDataExportArchive, EXPORT_ARCHIVE_ROOT } = await import(
  '../apps/web/lib/services/export.ts'
);
const { readZipEntries } = await import('../tests/zip.ts');

const PNG_1X1_RED = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const PNG_1X1_BLUE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`DR Drill Assertion Failed: ${message}`);
  }
}

async function main() {
  const started = performance.now();

  try {
    await ensureSchema();
    const dbc = getDb();

    // 1. Create 2 synthetic users
    const [user1] = await dbc
      .insert(schema.users)
      .values({
        email: `dr-user1-${runId.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      })
      .returning({ id: schema.users.id, email: schema.users.email });

    const [user2] = await dbc
      .insert(schema.users)
      .values({
        email: `dr-user2-${runId.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      })
      .returning({ id: schema.users.id, email: schema.users.email });

    // 2. Create accounts
    const acct1 = await saveAccount(user1.id, { name: 'DR Primary Account' });
    const acct2 = await saveAccount(user2.id, { name: 'DR Isolated Tenant2 Account' });

    // 3. Create trades for user1 and user2
    const u1Trade1 = await createTrade(user1.id, {
      accountId: acct1.id,
      symbol: 'NQ',
      direction: 'long',
      quantity: 2,
      entryPrice: 18500,
      exitPrice: 18525,
      entryTime: '2026-04-02T14:00:00.000Z',
      exitTime: '2026-04-02T14:30:00.000Z',
      fees: 8.4,
      notes: 'user1-dr-trade-1',
    });

    const u1Trade2 = await createTrade(user1.id, {
      accountId: acct1.id,
      symbol: 'ES',
      direction: 'short',
      quantity: 1,
      entryPrice: 5200,
      exitPrice: 5192,
      entryTime: '2026-04-03T15:00:00.000Z',
      exitTime: '2026-04-03T15:20:00.000Z',
      fees: 4.2,
      notes: 'user1-dr-trade-2',
    });

    const u2SecretNote = `TENANT2_SECRET_NOTE_${runId}`;
    const u2Trade = await createTrade(user2.id, {
      accountId: acct2.id,
      symbol: 'BTCUSD',
      direction: 'long',
      quantity: 1,
      entryPrice: 65000,
      exitPrice: 66000,
      entryTime: '2026-04-03T16:00:00.000Z',
      exitTime: '2026-04-03T16:45:00.000Z',
      fees: 10,
      notes: u2SecretNote,
    });

    const expectedNetPnlSum = Number((u1Trade1.netPnl + u1Trade2.netPnl).toFixed(2));

    // 4. Create private images with distinct thumbData
    const u1Img1Bytes = Buffer.concat([PNG_1X1_RED, Buffer.from(`user1-img1-${runId}`)]);
    const u1Thumb1Bytes = Buffer.concat([PNG_1X1_RED, Buffer.from(`user1-thumb1-${runId}`)]);

    const u1Img2Bytes = Buffer.concat([PNG_1X1_BLUE, Buffer.from(`user1-img2-${runId}`)]);
    const u1Thumb2Bytes = Buffer.concat([PNG_1X1_BLUE, Buffer.from(`user1-thumb2-${runId}`)]);

    const u2SecretImgMarker = `TENANT2_SECRET_IMAGE_BYTES_${runId}`;
    const u2ImgBytes = Buffer.concat([PNG_1X1_BLUE, Buffer.from(u2SecretImgMarker)]);
    const u2ThumbBytes = Buffer.concat([PNG_1X1_BLUE, Buffer.from(`TENANT2_SECRET_THUMB_${runId}`)]);

    const u1Img1 = await addTradeImage(user1.id, u1Img1Bytes, {
      tradeId: u1Trade1.id,
      caption: 'DR chart 1',
      thumbData: u1Thumb1Bytes,
    });
    const u1Img2 = await addTradeImage(user1.id, u1Img2Bytes, {
      tradeId: u1Trade2.id,
      caption: 'DR chart 2',
      thumbData: u1Thumb2Bytes,
    });
    await addTradeImage(user2.id, u2ImgBytes, {
      tradeId: u2Trade.id,
      caption: 'Tenant2 secret chart',
      thumbData: u2ThumbBytes,
    });

    const expectedChecksums = new Map([
      [u1Img1.id, { sha256: sha256(u1Img1Bytes), byteSize: u1Img1Bytes.byteLength }],
      [u1Img2.id, { sha256: sha256(u1Img2Bytes), byteSize: u1Img2Bytes.byteLength }],
    ]);

    // 5. Build archive for user1 and parse with tests/zip.ts
    const archive = await buildDataExportArchive(user1.id);
    const zipBuffer = Buffer.from(await new Response(archive.stream).arrayBuffer());
    const entries = readZipEntries(zipBuffer);

    const manifestKey = `${EXPORT_ARCHIVE_ROOT}/manifest.json`;
    const manifestEntry = entries.get(manifestKey);
    assert(Boolean(manifestEntry), `Missing ${manifestKey} in ZIP`);

    const manifestRaw = manifestEntry.data.toString('utf8');
    const manifest = JSON.parse(manifestRaw);

    // Verify netPnl sum
    const exportedNetPnlSum = Number(
      manifest.trades.reduce((acc, t) => acc + Number(t.netPnl), 0).toFixed(2)
    );
    assert(
      exportedNetPnlSum === expectedNetPnlSum,
      `netPnl sum mismatch: expected ${expectedNetPnlSum}, got ${exportedNetPnlSum}`
    );
    assert(manifest.trades.length === 2, `Expected 2 trades, got ${manifest.trades.length}`);

    // Verify every SHA-256 checksum and byte length inside ZIP
    assert(
      manifest.screenshots.length === 2,
      `Expected 2 screenshots in manifest, got ${manifest.screenshots.length}`
    );
    assert(
      manifest.archive.screenshotsIncluded === 2 && manifest.archive.screenshotsMissing === 0,
      `Unexpected archive screenshot counts: ${JSON.stringify(manifest.archive)}`
    );

    const verifiedImages = [];
    for (const s of manifest.screenshots) {
      assert(s.included === true, `Screenshot ${s.id} was not included`);
      const expected = expectedChecksums.get(s.id);
      assert(Boolean(expected), `Unexpected screenshot ID ${s.id} in manifest`);
      assert(
        s.sha256 === expected.sha256,
        `Manifest SHA-256 mismatch for ${s.id}: expected ${expected.sha256}, got ${s.sha256}`
      );
      assert(
        s.byteSize === expected.byteSize,
        `Manifest byteSize mismatch for ${s.id}: expected ${expected.byteSize}, got ${s.byteSize}`
      );

      const zipEntry = entries.get(`${EXPORT_ARCHIVE_ROOT}/${s.file}`);
      assert(Boolean(zipEntry), `Missing ZIP entry for ${s.file}`);
      const actualZipSha = sha256(zipEntry.data);
      assert(
        actualZipSha === expected.sha256,
        `ZIP entry SHA-256 mismatch for ${s.file}: expected ${expected.sha256}, got ${actualZipSha}`
      );
      assert(
        zipEntry.data.byteLength === expected.byteSize,
        `ZIP entry byteLength mismatch for ${s.file}: expected ${expected.byteSize}, got ${zipEntry.data.byteLength}`
      );

      verifiedImages.push({
        id: s.id,
        file: s.file,
        byteSize: zipEntry.data.byteLength,
        sha256: actualZipSha,
      });
    }

    // 6. Verify cross-tenant isolation (user2's bytes and IDs absent)
    assert(!manifestRaw.includes(user2.id), 'Cross-tenant leak: user2.id found in manifest');
    assert(!manifestRaw.includes(acct2.id), 'Cross-tenant leak: acct2.id found in manifest');
    assert(!manifestRaw.includes(u2Trade.id), 'Cross-tenant leak: u2Trade.id found in manifest');
    assert(!manifestRaw.includes(u2SecretNote), 'Cross-tenant leak: u2SecretNote found in manifest');
    assert(
      !zipBuffer.includes(Buffer.from(u2SecretImgMarker)),
      'Cross-tenant leak: user2 image bytes found in ZIP'
    );
    assert(
      !zipBuffer.includes(Buffer.from(`TENANT2_SECRET_THUMB_${runId}`)),
      'Cross-tenant leak: user2 thumb bytes found in ZIP'
    );

    const elapsedMs = Number((performance.now() - started).toFixed(2));
    const report = {
      status: 'PASS',
      elapsedMs,
      tempRoot,
      zipBytes: zipBuffer.byteLength,
      zipEntries: entries.size,
      expectedNetPnlSum,
      exportedNetPnlSum,
      verifiedImages,
      crossTenantIsolation: 'VERIFIED (user2 IDs, notes, and image/thumb bytes absent)',
    };

    console.log('=== HIGH TIMES TRADINGS Local DR Drill ===');
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await closeDb().catch(() => {});
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('DR drill failed:', err);
  process.exit(1);
});
