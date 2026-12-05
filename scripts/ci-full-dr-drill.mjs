#!/usr/bin/env node
/**
 * Full PostgreSQL + attachment Disaster Recovery (DR) drill for CI staging.
 *
 * Connects to DATABASE_ADMIN_URL (or DATABASE_URL), seeds a disposable
 * multi-tenant dataset (2 users, accounts, trades with known netPnl,
 * strategies, notes, and private images with distinct thumbData in an isolated
 * temp UPLOAD_DIR), dumps the database and tars UPLOAD_DIR, restores into a
 * fresh `htt_restore_test` database and empty restore upload directory, and
 * verifies record counts, netPnl financial totals, tenant ownership, original
 * screenshot SHA-256, and thumbnail SHA-256.
 *
 * Usage:
 *   node --conditions=react-server --import tsx scripts/ci-full-dr-drill.mjs
 */

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Pool } from 'pg';

const adminUrl = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
if (!adminUrl || !/^postgres(ql)?:\/\//i.test(adminUrl)) {
  console.error('DATABASE_ADMIN_URL or DATABASE_URL must be a postgres:// URL');
  process.exit(1);
}

const runId = randomUUID();
const tempRoot = path.join(os.tmpdir(), `htt-ci-dr-${runId}`);
const tempUploadDir = path.join(tempRoot, 'uploads-src');
const restoreUploadDir = path.join(tempRoot, 'uploads-restored');
const dumpDir = path.join(tempRoot, 'dump');
const dumpFile = path.join(dumpDir, 'htt_staging.dump');
const uploadsTar = path.join(dumpDir, 'uploads.tar.gz');
const restoreDbName = 'htt_restore_test';

mkdirSync(tempUploadDir, { recursive: true });
mkdirSync(restoreUploadDir, { recursive: true });
mkdirSync(dumpDir, { recursive: true });

// Ensure services write to the admin DB and isolated temp UPLOAD_DIR
process.env.DATABASE_URL = adminUrl;
process.env.UPLOAD_DIR = tempUploadDir;
process.env.NODE_ENV = 'test';

const { ensureSchema, getDb, closeDb, schema } = await import('@htt/db');
const { eq, inArray } = await import('drizzle-orm');
const { saveAccount } = await import('../apps/web/lib/services/accounts.ts');
const { saveStrategy } = await import('../apps/web/lib/services/strategies.ts');
const { createTrade } = await import('../apps/web/lib/services/trades.ts');
const { saveNote } = await import('../apps/web/lib/services/notes.ts');
const { addTradeImage } = await import('../apps/web/lib/services/images.ts');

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
    throw new Error(`CI Full DR Drill Assertion Failed: ${message}`);
  }
}

function hasPg16Tool(cmd) {
  try {
    const out = execFileSync(cmd, ['--version'], { encoding: 'utf8' });
    const match = out.match(/(\d+)\./);
    return match ? Number(match[1]) >= 16 : false;
  } catch {
    return false;
  }
}

function buildDbUrl(baseUrl, dbName) {
  const parsed = new URL(baseUrl);
  parsed.pathname = `/${dbName}`;
  return parsed.toString();
}

function dumpDatabase(urlStr, outPath) {
  if (process.env.CI !== 'true' && hasPg16Tool('pg_dump')) {
    execFileSync('pg_dump', [urlStr, '--no-owner', '--no-acl', '-Fc', '-f', outPath], {
      stdio: 'inherit',
    });
    return;
  }
  const u = new URL(urlStr);
  const host = u.hostname === 'localhost' ? '127.0.0.1' : u.hostname;
  const port = u.port || '5432';
  const dbName = u.pathname.replace(/^\//, '');
  execFileSync(
    'docker',
    [
      'run',
      '--rm',
      '--network',
      'host',
      '-v',
      `${path.dirname(outPath)}:/dump`,
      '-e',
      `PGPASSWORD=${decodeURIComponent(u.password)}`,
      'postgres:16-alpine',
      'pg_dump',
      '-h',
      host,
      '-p',
      port,
      '-U',
      decodeURIComponent(u.username),
      '--no-owner',
      '--no-acl',
      '-Fc',
      '-f',
      `/dump/${path.basename(outPath)}`,
      dbName,
    ],
    { stdio: 'inherit' }
  );
}

function restoreDatabase(adminUrlStr, targetDb, inPath) {
  if (process.env.CI !== 'true' && hasPg16Tool('pg_restore')) {
    const targetUrl = buildDbUrl(adminUrlStr, targetDb);
    execFileSync(
      'pg_restore',
      ['-d', targetUrl, '--no-owner', '--no-acl', '--exit-on-error', inPath],
      { stdio: 'inherit' }
    );
    return;
  }
  const u = new URL(adminUrlStr);
  const host = u.hostname === 'localhost' ? '127.0.0.1' : u.hostname;
  const port = u.port || '5432';
  execFileSync(
    'docker',
    [
      'run',
      '--rm',
      '--network',
      'host',
      '-v',
      `${path.dirname(inPath)}:/dump`,
      '-e',
      `PGPASSWORD=${decodeURIComponent(u.password)}`,
      'postgres:16-alpine',
      'pg_restore',
      '-h',
      host,
      '-p',
      port,
      '-U',
      decodeURIComponent(u.username),
      '-d',
      targetDb,
      '--no-owner',
      '--no-acl',
      '--exit-on-error',
      `/dump/${path.basename(inPath)}`,
    ],
    { stdio: 'inherit' }
  );
}

async function main() {
  const started = performance.now();
  const maintUrl = buildDbUrl(adminUrl, 'postgres');
  const restoreUrl = buildDbUrl(adminUrl, restoreDbName);
  const maintPool = new Pool({ connectionString: maintUrl, max: 2 });
  let restorePool = null;
  const createdUserIds = [];

  try {
    await ensureSchema();
    const dbc = getDb();

    // 1. Seed 2 disposable tenants
    const [user1] = await dbc
      .insert(schema.users)
      .values({
        email: `ci-dr-u1-${runId.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      })
      .returning({ id: schema.users.id });
    const [user2] = await dbc
      .insert(schema.users)
      .values({
        email: `ci-dr-u2-${runId.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      })
      .returning({ id: schema.users.id });

    createdUserIds.push(user1.id, user2.id);

    const acct1 = await saveAccount(user1.id, { name: 'CI DR Account 1' });
    const acct2 = await saveAccount(user2.id, { name: 'CI DR Account 2' });

    const strat1 = await saveStrategy(user1.id, { name: 'CI DR Strategy 1', entryRules: 'Breakout' });
    const strat2 = await saveStrategy(user2.id, { name: 'CI DR Strategy 2', entryRules: 'Mean Reversion' });

    const u1Trade1 = await createTrade(user1.id, {
      accountId: acct1.id,
      strategyId: strat1.id,
      symbol: 'NQ',
      direction: 'long',
      quantity: 2,
      entryPrice: 18500,
      exitPrice: 18525,
      entryTime: '2026-04-02T14:00:00.000Z',
      exitTime: '2026-04-02T14:30:00.000Z',
      fees: 8.4,
      notes: `u1-t1-${runId}`,
    });
    const u1Trade2 = await createTrade(user1.id, {
      accountId: acct1.id,
      strategyId: strat1.id,
      symbol: 'ES',
      direction: 'short',
      quantity: 1,
      entryPrice: 5200,
      exitPrice: 5192,
      entryTime: '2026-04-03T15:00:00.000Z',
      exitTime: '2026-04-03T15:20:00.000Z',
      fees: 4.2,
      notes: `u1-t2-${runId}`,
    });
    const u2Trade1 = await createTrade(user2.id, {
      accountId: acct2.id,
      strategyId: strat2.id,
      symbol: 'BTCUSD',
      direction: 'long',
      quantity: 1,
      entryPrice: 65000,
      exitPrice: 66000,
      entryTime: '2026-04-03T16:00:00.000Z',
      exitTime: '2026-04-03T16:45:00.000Z',
      fees: 10,
      notes: `u2-t1-${runId}`,
    });

    const u1ExpectedNetPnl = Number((u1Trade1.netPnl + u1Trade2.netPnl).toFixed(2));
    const u2ExpectedNetPnl = Number(u2Trade1.netPnl.toFixed(2));

    const u1Note = await saveNote(user1.id, {
      title: 'CI DR Note 1',
      body: `User 1 note body ${runId}`,
      tags: ['dr'],
    });
    const u2Note = await saveNote(user2.id, {
      title: 'CI DR Note 2',
      body: `User 2 note body ${runId}`,
      tags: ['dr'],
    });

    const imgPayloads = [
      {
        userId: user1.id,
        tradeId: u1Trade1.id,
        caption: 'u1-img-1',
        data: Buffer.concat([PNG_1X1_RED, Buffer.from(`u1-img1-${runId}`)]),
        thumbData: Buffer.concat([PNG_1X1_RED, Buffer.from(`u1-thumb1-${runId}`)]),
      },
      {
        userId: user1.id,
        tradeId: u1Trade2.id,
        caption: 'u1-img-2',
        data: Buffer.concat([PNG_1X1_BLUE, Buffer.from(`u1-img2-${runId}`)]),
        thumbData: Buffer.concat([PNG_1X1_BLUE, Buffer.from(`u1-thumb2-${runId}`)]),
      },
      {
        userId: user2.id,
        tradeId: u2Trade1.id,
        caption: 'u2-img-1',
        data: Buffer.concat([PNG_1X1_BLUE, Buffer.from(`u2-img1-${runId}`)]),
        thumbData: Buffer.concat([PNG_1X1_BLUE, Buffer.from(`u2-thumb1-${runId}`)]),
      },
    ];

    const expectedImages = new Map();
    for (const item of imgPayloads) {
      const created = await addTradeImage(item.userId, item.data, {
        tradeId: item.tradeId,
        caption: item.caption,
        thumbData: item.thumbData,
      });
      expectedImages.set(created.id, {
        userId: item.userId,
        tradeId: item.tradeId,
        origSha: sha256(item.data),
        thumbSha: sha256(item.thumbData),
      });
    }

    // 2. Dump database and tar UPLOAD_DIR
    dumpDatabase(adminUrl, dumpFile);
    execFileSync('tar', ['-czf', uploadsTar, '-C', tempUploadDir, '.'], { stdio: 'inherit' });

    // 3. Create fresh htt_restore_test DB, restore dump, untar uploads
    await maintPool.query(`DROP DATABASE IF EXISTS ${restoreDbName} WITH (FORCE)`);
    await maintPool.query(`CREATE DATABASE ${restoreDbName}`);
    restoreDatabase(adminUrl, restoreDbName, dumpFile);
    execFileSync('tar', ['-xzf', uploadsTar, '-C', restoreUploadDir], { stdio: 'inherit' });

    // 4. Verify restored DB + restored uploads
    restorePool = new Pool({ connectionString: restoreUrl, max: 2 });

    const migRes = await restorePool.query('SELECT count(*)::int AS cnt FROM htt_migrations');
    assert(migRes.rows[0].cnt >= 7, `Expected >= 7 migrations, got ${migRes.rows[0].cnt}`);

    // Verify record counts & tenant ownership
    const countQueries = [
      { table: 'trading_accounts', expectedByUser: new Map([[user1.id, 1], [user2.id, 1]]) },
      { table: 'strategies', expectedByUser: new Map([[user1.id, 1], [user2.id, 1]]) },
      { table: 'trades', expectedByUser: new Map([[user1.id, 2], [user2.id, 1]]) },
      { table: 'notebook_entries', expectedByUser: new Map([[user1.id, 1], [user2.id, 1]]) },
      { table: 'trade_images', expectedByUser: new Map([[user1.id, 2], [user2.id, 1]]) },
    ];

    for (const { table, expectedByUser } of countQueries) {
      const res = await restorePool.query(
        `SELECT user_id, count(*)::int AS cnt FROM ${table} WHERE user_id = ANY($1::uuid[]) GROUP BY user_id`,
        [[user1.id, user2.id]]
      );
      const actual = new Map(res.rows.map((r) => [r.user_id, r.cnt]));
      for (const [uid, expectedCount] of expectedByUser) {
        assert(
          actual.get(uid) === expectedCount,
          `${table} count mismatch for ${uid}: expected ${expectedCount}, got ${actual.get(uid)}`
        );
      }
    }

    // Verify exact netPnl financial totals per tenant
    const pnlRes = await restorePool.query(
      `SELECT user_id, round(sum(net_pnl)::numeric, 2)::float8 AS total_net_pnl
       FROM trades WHERE user_id = ANY($1::uuid[]) GROUP BY user_id`,
      [[user1.id, user2.id]]
    );
    const pnlMap = new Map(pnlRes.rows.map((r) => [r.user_id, r.total_net_pnl]));
    assert(
      pnlMap.get(user1.id) === u1ExpectedNetPnl,
      `user1 netPnl mismatch: expected ${u1ExpectedNetPnl}, got ${pnlMap.get(user1.id)}`
    );
    assert(
      pnlMap.get(user2.id) === u2ExpectedNetPnl,
      `user2 netPnl mismatch: expected ${u2ExpectedNetPnl}, got ${pnlMap.get(user2.id)}`
    );

    // Verify specific record ownership (accounts, strategies, notes, trades)
    const ownershipChecks = [
      ['trading_accounts', acct1.id, user1.id],
      ['trading_accounts', acct2.id, user2.id],
      ['strategies', strat1.id, user1.id],
      ['strategies', strat2.id, user2.id],
      ['notebook_entries', u1Note.id, user1.id],
      ['notebook_entries', u2Note.id, user2.id],
      ['trades', u1Trade1.id, user1.id],
      ['trades', u1Trade2.id, user1.id],
      ['trades', u2Trade1.id, user2.id],
    ];
    for (const [table, rowId, expectedOwner] of ownershipChecks) {
      const r = await restorePool.query(`SELECT user_id FROM ${table} WHERE id = $1`, [rowId]);
      assert(r.rows[0]?.user_id === expectedOwner, `Ownership mismatch in ${table} for ${rowId}`);
    }

    // Verify original screenshot SHA-256 and thumbnail SHA-256 from restored UPLOAD_DIR
    const imgRes = await restorePool.query(
      `SELECT id, user_id, trade_id, storage_key, thumb_key
       FROM trade_images WHERE user_id = ANY($1::uuid[])`,
      [[user1.id, user2.id]]
    );
    assert(imgRes.rows.length === 3, `Expected 3 trade_images rows, got ${imgRes.rows.length}`);

    const verifiedImages = [];
    for (const row of imgRes.rows) {
      const expected = expectedImages.get(row.id);
      assert(Boolean(expected), `Unexpected image id ${row.id}`);
      assert(row.user_id === expected.userId, `Image ${row.id} user_id mismatch`);
      assert(row.trade_id === expected.tradeId, `Image ${row.id} trade_id mismatch`);
      assert(row.thumb_key && row.thumb_key !== row.storage_key, `Image ${row.id} missing distinct thumb_key`);

      const restoredOrig = readFileSync(path.join(restoreUploadDir, row.storage_key));
      const restoredThumb = readFileSync(path.join(restoreUploadDir, row.thumb_key));

      const actualOrigSha = sha256(restoredOrig);
      const actualThumbSha = sha256(restoredThumb);

      assert(
        actualOrigSha === expected.origSha,
        `Original SHA-256 mismatch for ${row.id}: expected ${expected.origSha}, got ${actualOrigSha}`
      );
      assert(
        actualThumbSha === expected.thumbSha,
        `Thumbnail SHA-256 mismatch for ${row.id}: expected ${expected.thumbSha}, got ${actualThumbSha}`
      );

      verifiedImages.push({
        id: row.id,
        userId: row.user_id,
        origSha: actualOrigSha,
        thumbSha: actualThumbSha,
      });
    }

    const elapsedMs = Number((performance.now() - started).toFixed(2));
    console.log('=== HIGH TIMES TRADINGS CI Full DR Drill ===');
    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          elapsedMs,
          restoreDbName,
          migrations: migRes.rows[0].cnt,
          netPnl: {
            user1: { expected: u1ExpectedNetPnl, restored: pnlMap.get(user1.id) },
            user2: { expected: u2ExpectedNetPnl, restored: pnlMap.get(user2.id) },
          },
          verifiedImages,
        },
        null,
        2
      )
    );
  } finally {
    await restorePool?.end().catch(() => {});
    await maintPool.query(`DROP DATABASE IF EXISTS ${restoreDbName} WITH (FORCE)`).catch(() => {});
    await maintPool.end().catch(() => {});

    if (createdUserIds.length > 0) {
      try {
        await getDb().delete(schema.users).where(inArray(schema.users.id, createdUserIds));
      } catch {
        // Ignore cleanup errors
      }
    }
    await closeDb().catch(() => {});
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('CI Full DR Drill failed:', err);
  process.exit(1);
});
