import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100';
const OUT = 'docs/media/obsidian';
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass1234';

const PUBLIC_ROUTES = [
  ['home', '/'],
  ['features', '/features'],
  ['markets', '/markets'],
  ['pricing', '/pricing'],
  ['demo', '/demo'],
];

const APP_ROUTES = [
  ['dashboard', '/dashboard'],
  ['calendar', '/calendar'],
  ['ledger', '/ledger'],
  ['analytics', '/analytics'],
  ['accounts', '/accounts'],
  ['playbook', '/playbook'],
  ['review', '/review'],
  ['vault', '/vault'],
  ['import', '/import'],
  ['settings', '/settings'],
  ['billing', '/billing'],
  ['notebook', '/notebook'],
  ['backtest', '/backtest'],
  ['sessions', '/sessions'],
];

const MOBILE_ROUTES = [
  ['home', '/'],
  ['demo', '/demo'],
  ['dashboard', '/dashboard'],
  ['calendar', '/calendar'],
  ['ledger', '/ledger'],
  ['analytics', '/analytics'],
  ['settings', '/settings'],
  ['vault', '/vault'],
];

const ONLY = process.env.CAPTURE_ONLY?.split(',').map((name) => name.trim()).filter(Boolean);
const selected = (name) => !ONLY || ONLY.includes(name);

async function capture(page, name, path, suffix, viewport) {
  if (!selected(name)) return;
  await page.setViewportSize(viewport);
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/${name}-${suffix}.png` });
  console.log(`captured ${name} ${suffix}`);
}

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

for (const [name, path] of PUBLIC_ROUTES) {
  await capture(page, name, path, '1440', { width: 1440, height: 900 });
}

await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await page.getByLabel('Email').fill(DEMO_EMAIL);
await page.getByLabel('Password').fill(DEMO_PASSWORD);
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL(/\/dashboard/, { timeout: 30_000 });

for (const [name, path] of APP_ROUTES) {
  await capture(page, name, path, '1440', { width: 1440, height: 900 });
}

for (const [name, path] of MOBILE_ROUTES) {
  await capture(page, name, path, '390', { width: 390, height: 844 });
}

await browser.close();
