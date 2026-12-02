#!/usr/bin/env node
/**
 * Read-only smoke check for a deployed or local HIGH TIMES TRADINGS instance.
 *
 * It only issues GET requests, follows no redirects and never signs in or writes
 * data. That makes it safe to run against staging and production after a deploy.
 *
 * Usage:
 *   SMOKE_BASE_URL=https://staging.example.com node scripts/smoke-check.mjs
 *   SMOKE_BASE_URL=https://example.com SMOKE_EXPECT_VERSION=2.0.0 npm run smoke
 *
 * Production origins must be HTTPS. Plain HTTP is allowed only for loopback
 * (local development) unless SMOKE_ALLOW_HTTP=1 is set explicitly.
 */

const rawBase = (process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:3100').trim();
const jsonOutput = process.env.SMOKE_JSON === '1';
const timeoutMs = Math.max(1000, Number(process.env.SMOKE_TIMEOUT_MS ?? 10_000));
const expectVersion = (process.env.SMOKE_EXPECT_VERSION ?? '').trim();
const redirectStatuses = new Set([301, 302, 303, 307, 308]);

function fatal(message) {
  if (jsonOutput) {
    console.log(JSON.stringify({ base: rawBase, error: message, checks: [] }, null, 2));
  } else {
    console.error(`Smoke check configuration error: ${message}`);
  }
  process.exit(2);
}

let base;
try {
  base = new URL(rawBase);
} catch {
  fatal(`SMOKE_BASE_URL is not a valid URL: ${rawBase}`);
}

if (base.pathname !== '/' && base.pathname !== '') {
  fatal('SMOKE_BASE_URL must be an origin without a path');
}
if (base.protocol !== 'http:' && base.protocol !== 'https:') {
  fatal('SMOKE_BASE_URL must use http or https');
}

const loopback = ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(base.hostname);
if (base.protocol === 'http:' && !loopback && process.env.SMOKE_ALLOW_HTTP !== '1') {
  fatal('refusing to smoke-check a non-loopback origin over plain HTTP; use HTTPS or SMOKE_ALLOW_HTTP=1');
}

const origin = base.origin;
const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(new URL(path, origin), {
      redirect: 'manual',
      headers: { 'user-agent': 'htt-smoke/2.0', accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function text(path) {
  const response = await request(path);
  return { response, body: await response.text() };
}

async function check(name, fn) {
  const started = performance.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail, ms: Math.round(performance.now() - started) });
  } catch (error) {
    results.push({
      name,
      ok: false,
      detail: error instanceof Error ? error.message : 'unknown failure',
      ms: Math.round(performance.now() - started),
    });
  }
}

let staticAsset = null;

await check('health endpoint', async () => {
  const { response, body } = await text('/api/health');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(
    (response.headers.get('content-type') ?? '').includes('application/json'),
    'health response is not JSON'
  );
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error('health response is not valid JSON');
  }
  assert(json.status === 'ok', `health status is ${String(json.status)}`);
  assert(!Number.isNaN(Date.parse(json.timestamp)), 'health timestamp is not parseable');
  assert(
    Object.keys(json).sort().join(',') === 'status,timestamp',
    `health exposes unexpected fields: ${Object.keys(json).sort().join(',')}`
  );
  assert(
    (response.headers.get('cache-control') ?? '').includes('no-store'),
    'health response is cacheable'
  );
  return '200, status=ok, minimal body';
});

await check('homepage', async () => {
  const { response, body } = await text('/');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(
    (response.headers.get('content-type') ?? '').includes('text/html'),
    'homepage is not HTML'
  );
  assert(/HIGH TIMES TRADINGS/i.test(body), 'homepage does not contain the product name');
  assert(/<title>[^<]*HIGH TIMES/i.test(body), 'homepage title is missing');
  const match = body.match(/\/_next\/static\/[^"'\\\s]+\.(?:js|css)/);
  staticAsset = match?.[0] ?? null;
  assert(staticAsset, 'homepage does not reference a compiled static asset');
  return '200, brand and build asset present';
});

await check('compiled asset', async () => {
  assert(staticAsset, 'no compiled asset was discovered on the homepage');
  const response = await request(staticAsset);
  assert(response.status === 200, `asset returned ${response.status}`);
  assert((response.headers.get('content-type') ?? '').length > 0, 'asset has no content type');
  await response.arrayBuffer();
  return `200 ${staticAsset}`;
});

await check('pricing and trial copy', async () => {
  const { response, body } = await text('/pricing');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(body.includes('$5') && body.includes('$35'), 'monthly/annual prices are missing');
  assert(/14-day free trial/i.test(body), 'trial copy is missing');
  return '200, $5/$35 plans and trial copy present';
});

await check('login page', async () => {
  const { response, body } = await text('/login');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(/sign in/i.test(body), 'login page has no sign-in copy');
  return '200';
});

await check('status page', async () => {
  const { response, body } = await text('/status');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(body.includes('System status'), 'status page heading is missing');
  assert(body.includes('Database'), 'status page has no database component');
  if (expectVersion) {
    assert(body.includes(`Version ${expectVersion}`), `status page does not show version ${expectVersion}`);
  }
  return expectVersion ? `200, version ${expectVersion}` : '200';
});

await check('security headers', async () => {
  const response = await request('/');
  assert(response.status === 200, `expected 200, received ${response.status}`);
  assert(
    (response.headers.get('x-content-type-options') ?? '').toLowerCase() === 'nosniff',
    'x-content-type-options is not nosniff'
  );
  assert(
    (response.headers.get('referrer-policy') ?? '').toLowerCase() ===
      'strict-origin-when-cross-origin',
    'referrer-policy is missing or wrong'
  );
  assert(
    (response.headers.get('x-frame-options') ?? '').toUpperCase() === 'DENY',
    'x-frame-options is not DENY'
  );
  assert(
    (response.headers.get('permissions-policy') ?? '').includes('camera=()'),
    'permissions-policy is missing'
  );
  assert(!response.headers.get('x-powered-by'), 'x-powered-by is still exposed');
  await response.arrayBuffer();
  return 'hardening headers present, x-powered-by absent';
});

await check('unauthenticated dashboard redirect', async () => {
  const response = await request('/dashboard');
  assert(
    redirectStatuses.has(response.status),
    `expected a redirect, received ${response.status}`
  );
  const location = response.headers.get('location') ?? '';
  assert(location.includes('/login'), `redirect does not point at /login: ${location}`);
  return `${response.status} → ${location}`;
});

await check('unauthenticated admin redirect', async () => {
  const response = await request('/admin');
  assert(
    redirectStatuses.has(response.status),
    `expected a redirect, received ${response.status}`
  );
  const location = response.headers.get('location') ?? '';
  assert(location.includes('/login'), `redirect does not point at /login: ${location}`);
  return `${response.status} → ${location}`;
});

await check('unauthenticated export gate', async () => {
  const { response, body } = await text('/api/export');
  assert(response.status === 401, `expected 401, received ${response.status}`);
  assert(/sign in required/i.test(body), 'export gate did not return the expected message');
  assert(
    (response.headers.get('cache-control') ?? '').includes('no-store'),
    'export gate response is cacheable'
  );
  return '401, no session';
});

const failed = results.filter((result) => !result.ok).length;
const summary = {
  base: origin,
  timestamp: new Date().toISOString(),
  passed: results.length - failed,
  failed,
  checks: results,
};

if (jsonOutput) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`Deployment smoke check — ${origin}`);
  for (const result of results) {
    const status = result.ok ? 'PASS' : 'FAIL';
    console.log(`${status}  ${result.name} (${result.ms} ms)${result.detail ? ` — ${result.detail}` : ''}`);
  }
  console.log(`Summary: ${summary.passed} passed, ${summary.failed} failed`);
}

process.exitCode = failed > 0 ? 1 : 0;
