#!/usr/bin/env node
/**
 * Read-only load probe.
 *
 * Hits public and authenticated-redirect surfaces with a fixed concurrency and
 * reports latency percentiles. It never writes data and never signs in, so it is
 * safe against a local or staging instance. Use it before a release to confirm
 * a page still answers under concurrency, not as a substitute for a real
 * distributed load test.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3100 REQUESTS=200 CONCURRENCY=10 npm run load
 *   PATHS=/api/health,/login,/pricing npm run load
 */

const base = (process.env.BASE_URL ?? 'http://127.0.0.1:3100').replace(/\/$/, '');
const paths = (process.env.PATHS ?? '/api/health,/login,/pricing')
  .split(',')
  .map((p) => p.trim())
  .filter(Boolean)
  // Accept paths with or without a leading slash (Windows shells may rewrite it).
  .map((p) => (p.startsWith('/') ? p : `/${p}`));
const total = Math.max(1, Number(process.env.REQUESTS ?? 200));
const concurrency = Math.max(1, Math.min(Number(process.env.CONCURRENCY ?? 10), 100));

const latencies = [];
const statuses = new Map();
const failures = [];
let index = 0;

async function worker() {
  while (index < total) {
    const current = index++;
    const path = paths[current % paths.length];
    const started = performance.now();
    try {
      const response = await fetch(`${base}${path}`, { redirect: 'manual' });
      const elapsed = performance.now() - started;
      latencies.push(elapsed);
      statuses.set(response.status, (statuses.get(response.status) ?? 0) + 1);
      if (response.status >= 500) failures.push(`${path} → ${response.status}`);
      // Drain the body so the connection can be reused.
      await response.arrayBuffer();
    } catch (error) {
      latencies.push(performance.now() - started);
      failures.push(`${path} → ${error instanceof Error ? error.message : 'network error'}`);
      statuses.set(0, (statuses.get(0) ?? 0) + 1);
    }
  }
}

function percentile(sorted, value) {
  const position = (sorted.length - 1) * value;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

const startedAll = performance.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const wallMs = performance.now() - startedAll;
const sorted = latencies.sort((a, b) => a - b);

console.log(`Load probe: ${total} requests, concurrency ${concurrency}, ${base}`);
console.log(`Wall time: ${(wallMs / 1000).toFixed(2)}s · ${(total / (wallMs / 1000)).toFixed(1)} req/s`);
console.log(
  `Latency ms: p50 ${percentile(sorted, 0.5).toFixed(1)} · p95 ${percentile(sorted, 0.95).toFixed(1)} · p99 ${percentile(sorted, 0.99).toFixed(1)} · max ${sorted[sorted.length - 1].toFixed(1)}`
);
console.log(`Statuses: ${[...statuses.entries()].map(([code, count]) => `${code || 'ERR'}×${count}`).join(' · ')}`);

const failed = failures.length;
if (failed > 0) {
  console.error(`Failures: ${failed}`);
  for (const failure of failures.slice(0, 10)) console.error(`  ${failure}`);
  process.exitCode = 1;
} else {
  console.log('Failures: 0');
}
