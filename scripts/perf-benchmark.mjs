#!/usr/bin/env node
/**
 * Isolated performance & multi-tenant concurrency benchmark.
 *
 * Benchmarks:
 *   1. @htt/engine (computeTradeMetrics, INSTRUMENTS) & @htt/analytics
 *      (summarize, equityCurve, calendarMonth, breakdown, weekdayHourMatrix)
 *      across 1,000, 10,000, and 50,000 synthetic trades (NQ, ES, EURUSD, BTCUSD).
 *   2. 20 concurrent multi-tenant DB reads across 2 synthetic tenants against an
 *      isolated disposable PGLITE_DATA_DIR in os.tmpdir() (or DATABASE_URL if set).
 *
 * Never touches .data/.
 *
 * Usage:
 *   node --conditions=react-server --import tsx scripts/perf-benchmark.mjs
 */

import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const useTempPglite = !process.env.DATABASE_URL && !process.env.HTT_DATABASE_URL;
const tempDbDir = useTempPglite
  ? path.join(os.tmpdir(), `htt-perf-bench-${randomUUID()}`)
  : null;

if (tempDbDir) {
  process.env.PGLITE_DATA_DIR = tempDbDir;
}
process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';

const { computeTradeMetrics, INSTRUMENTS } = await import('@htt/engine');
const {
  summarize,
  equityCurve,
  calendarMonth,
  breakdown,
  weekdayHourMatrix,
} = await import('@htt/analytics');
const { ensureSchema, getSystemDb, closeDb, schema } = await import('@htt/db');
const { saveAccount } = await import('../apps/web/lib/services/accounts.ts');
const { createTrade, listTrades } = await import('../apps/web/lib/services/trades.ts');

const TARGET_SYMBOLS = ['NQ', 'ES', 'EURUSD', 'BTCUSD'];
const instrumentMap = new Map(
  TARGET_SYMBOLS.map((sym) => {
    const inst = INSTRUMENTS.find((i) => i.symbol === sym);
    if (!inst) throw new Error(`Missing instrument ${sym} in INSTRUMENTS`);
    return [sym, inst];
  })
);

function rssMb() {
  return Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2));
}

function generateSyntheticTrades(count) {
  const trades = new Array(count);
  const baseMs = Date.UTC(2026, 3, 1, 13, 30, 0); // 2026-04-01T13:30:00Z
  const accountIds = ['acct-sim-1', 'acct-sim-2'];

  for (let i = 0; i < count; i += 1) {
    const symbol = TARGET_SYMBOLS[i % TARGET_SYMBOLS.length];
    const inst = instrumentMap.get(symbol);
    const direction = i % 2 === 0 ? 'long' : 'short';
    const quantity = symbol === 'EURUSD' ? 0.5 : symbol === 'BTCUSD' ? 0.25 : 1 + (i % 3);

    const basePrice =
      symbol === 'NQ'
        ? 18500
        : symbol === 'ES'
          ? 5200
          : symbol === 'EURUSD'
            ? 1.085
            : 65000;
    const step =
      symbol === 'NQ'
        ? 12.5
        : symbol === 'ES'
          ? 4.25
          : symbol === 'EURUSD'
            ? 0.0018
            : 450;

    const isWin = i % 5 !== 0;
    const delta = (isWin ? 1 : -0.8) * step * ((i % 4) + 1);
    const entryPrice = basePrice + (i % 10) * inst.tickSize;
    const exitPrice =
      direction === 'long' ? entryPrice + delta : entryPrice - delta;

    const entryMs = baseMs + (i % 90) * 86_400_000 + (i % 8) * 3_600_000;
    const exitMs = entryMs + (15 + (i % 45)) * 60_000;
    const entryTime = new Date(entryMs).toISOString();
    const exitTime = new Date(exitMs).toISOString();
    const accountId = accountIds[i % accountIds.length];

    const input = {
      accountId,
      symbol,
      direction,
      quantity,
      entryPrice,
      exitPrice,
      entryTime,
      exitTime,
      stopLoss: null,
      fees: inst.defaultFees * quantity,
      financing: 0,
      swap: 0,
      funding: 0,
      pnlOverride: null,
      fxRate: 1,
    };

    const computed = computeTradeMetrics(input, inst);

    trades[i] = {
      id: `bench-trade-${i}`,
      accountId,
      symbol,
      assetClass: inst.assetClass,
      direction,
      quantity,
      entryPrice,
      exitPrice,
      entryTime,
      exitTime,
      stopLoss: null,
      takeProfit: null,
      fees: input.fees,
      financing: 0,
      swap: 0,
      funding: 0,
      grossPnl: computed.grossPnl,
      netPnl: computed.netPnl,
      brokerPnl: null,
      pnlOverride: null,
      points: computed.points,
      ticks: computed.ticks,
      riskAmount: computed.riskAmount,
      rMultiple: computed.rMultiple,
      fxRate: 1,
      strategyId: null,
      session: i % 2 === 0 ? 'NY' : 'London',
      setupQuality: (i % 5) + 1,
      grade: isWin ? 'A' : 'B',
      emotion: 'calm',
      mistakes: [],
      lessons: '',
      tags: ['bench'],
      notes: '',
      reviewed: true,
      dedupeKey: computed.dedupeKey,
      importBatchId: null,
      source: 'demo',
      calculatorVersion: computed.calculatorVersion,
      createdAt: entryTime,
      updatedAt: exitTime,
    };
  }

  return trades;
}

function timeOp(fn) {
  const t0 = performance.now();
  const result = fn();
  const ms = Number((performance.now() - t0).toFixed(2));
  return { ms, result };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function runAnalyticsBenchmarks() {
  const sizes = [1_000, 10_000, 50_000];
  const results = [];

  for (const count of sizes) {
    const gen = timeOp(() => generateSyntheticTrades(count));
    const trades = gen.result;

    const sumRes = timeOp(() => summarize(trades, 'America/New_York', 50_000));
    const eqRes = timeOp(() => equityCurve(trades));
    const calRes = timeOp(() => calendarMonth(trades, 2026, 3, 'America/New_York', []));
    const bdRes = timeOp(() => breakdown(trades, 'symbol', 'America/New_York'));
    const whRes = timeOp(() => weekdayHourMatrix(trades, 'America/New_York'));

    results.push({
      trades: count,
      generateAndComputeMs: gen.ms,
      summarizeMs: sumRes.ms,
      equityCurveMs: eqRes.ms,
      calendarMonthMs: calRes.ms,
      breakdownMs: bdRes.ms,
      weekdayHourMatrixMs: whRes.ms,
      rssMb: rssMb(),
    });
  }

  return results;
}

async function runConcurrentDbBenchmark() {
  await ensureSchema();
  const dbc = getSystemDb();

  const [u1] = await dbc
    .insert(schema.users)
    .values({
      email: `perf-t1-${randomUUID().slice(0, 8)}@example.test`,
      passwordHash: 'scrypt$16384$8$1$AA$AA',
    })
    .returning({ id: schema.users.id });
  const [u2] = await dbc
    .insert(schema.users)
    .values({
      email: `perf-t2-${randomUUID().slice(0, 8)}@example.test`,
      passwordHash: 'scrypt$16384$8$1$AA$AA',
    })
    .returning({ id: schema.users.id });

  const acct1 = await saveAccount(u1.id, { name: 'Perf Tenant 1 Account' });
  const acct2 = await saveAccount(u2.id, { name: 'Perf Tenant 2 Account' });

  for (let i = 0; i < 10; i += 1) {
    const sym = TARGET_SYMBOLS[i % TARGET_SYMBOLS.length];
    const base = sym === 'NQ' ? 18500 : sym === 'ES' ? 5200 : sym === 'EURUSD' ? 1.08 : 65000;
    const step = sym === 'EURUSD' ? 0.001 : 10;
    await createTrade(u1.id, {
      accountId: acct1.id,
      symbol: sym,
      direction: 'long',
      quantity: 1,
      entryPrice: base,
      exitPrice: base + step,
      entryTime: '2026-04-01T14:00:00.000Z',
      exitTime: '2026-04-01T14:15:00.000Z',
      notes: 'tenant-1-perf',
    });
    await createTrade(u2.id, {
      accountId: acct2.id,
      symbol: sym,
      direction: 'short',
      quantity: 1,
      entryPrice: base,
      exitPrice: base - step,
      entryTime: '2026-04-01T15:00:00.000Z',
      exitTime: '2026-04-01T15:15:00.000Z',
      notes: 'tenant-2-perf',
    });
  }

  const concurrency = 20;
  const latencies = [];
  const tStart = performance.now();

  await Promise.all(
    Array.from({ length: concurrency }, async (_, idx) => {
      const tenantId = idx % 2 === 0 ? u1.id : u2.id;
      const expectedNote = idx % 2 === 0 ? 'tenant-1-perf' : 'tenant-2-perf';
      const qStart = performance.now();
      const rows = await listTrades(tenantId, { limit: 100 });
      const elapsed = performance.now() - qStart;
      latencies.push(elapsed);

      if (rows.length !== 10 || rows.some((r) => r.notes !== expectedNote)) {
        throw new Error(`Tenant isolation check failed for ${tenantId}`);
      }
    })
  );

  const totalMs = Number((performance.now() - tStart).toFixed(2));
  const sorted = [...latencies].sort((a, b) => a - b);

  return {
    backend: useTempPglite ? `PGlite (${tempDbDir})` : 'PostgreSQL (DATABASE_URL)',
    concurrentReads: concurrency,
    tenants: 2,
    totalMs,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    rssMb: rssMb(),
  };
}

async function main() {
  try {
    console.log('=== HIGH TIMES TRADINGS Performance Benchmark ===');
    const analytics = await runAnalyticsBenchmarks();
    console.log('\n[Analytics Benchmarks]');
    console.table(analytics);

    const dbBench = await runConcurrentDbBenchmark();
    console.log('\n[Concurrent Multi-Tenant DB Benchmark]');
    console.log(JSON.stringify(dbBench, null, 2));
  } finally {
    await closeDb().catch(() => {});
    if (tempDbDir) {
      rmSync(tempDbDir, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
