import { chromium } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100';
const OUT = 'docs/media/obsidian';
const SECRET = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function totpNow(secret) {
  const clean = secret.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) throw new Error('Invalid base32 character.');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByLabel('Email').fill(process.env.ADMIN_EMAIL ?? 'owner@hightimestradings.local');
await page.getByLabel('Password').fill(process.env.ADMIN_PASSWORD ?? 'OwnerPass1234');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL(/\/login\/mfa/, { timeout: 30_000 });
await page.getByLabel('Authentication code').fill(totpNow(SECRET));
await page.getByRole('button', { name: 'Verify and sign in' }).click();
await page.waitForURL(/\/dashboard/, { timeout: 30_000 });

for (const [name, path] of [
  ['admin', '/admin'],
  ['admin-customers', '/admin/customers'],
  ['admin-ops', '/admin/ops'],
  ['admin-support', '/admin/support'],
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}-1440.png` });
  console.log(`captured ${name}`);
}

await browser.close();
