#!/usr/bin/env node
/**
 * Captures the screenshots referenced by the documentation.
 *
 * Requires a running dev server and the locally installed Chrome:
 *   PLAYWRIGHT_CHANNEL=chrome node scripts/capture-media.mjs
 *
 * The demo and owner accounts come from the documented seed defaults; override
 * them with the same environment variables the seed uses. This writes PNGs into
 * docs/media and does not modify application data.
 */

import { createHmac } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = (process.env.BASE_URL ?? 'http://127.0.0.1:3100').replace(/\/$/, '');
const out = 'docs/media';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'chrome';
const demoEmail = process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local';
const demoPassword = process.env.DEMO_PASSWORD ?? 'DemoPass1234';
const adminEmail = process.env.ADMIN_EMAIL ?? 'owner@hightimestradings.local';
const adminPassword = process.env.ADMIN_PASSWORD ?? 'OwnerPass1234';
const adminSecret = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

function base32Decode(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const character of input.toUpperCase().replace(/=+$/, '')) {
    const index = alphabet.indexOf(character);
    if (index === -1) continue;
    bits += index.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let offset = 0; offset + 8 <= bits.length; offset += 8) {
    bytes.push(Number.parseInt(bits.slice(offset, offset + 8), 2));
  }
  return Buffer.from(bytes);
}

function totpNow(secret) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  message.writeUInt32BE(counter >>> 0, 4);
  const digest = createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000;
  return String(code).padStart(6, '0');
}

async function signIn(page, email, password) {
  await page.goto(`${base}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/dashboard|\/login\/mfa/, { timeout: 30_000 });
  if (page.url().includes('/login/mfa')) {
    await page.getByLabel('Authentication code').fill(totpNow(adminSecret));
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
  }
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
}

async function main() {
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: channel || undefined });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();

  async function capture(name, path, fullPage = false) {
    await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage });
    console.log(`· ${name} ← ${path}`);
  }

  await capture('00-home', '/');
  await capture('01-login', '/login');
  await capture('11-pricing', '/pricing', true);
  await capture('12-features', '/features', true);
  await capture('13-help', '/help', true);

  await signIn(page, demoEmail, demoPassword);
  await capture('02-command-center', '/dashboard');
  await capture('03-performance-lab', '/analytics');
  await capture('04-ledger', '/ledger');
  await capture('05-calendar', '/calendar');
  await capture('06-import', '/import');
  await capture('07-import-guide', '/import/guide');
  await capture('08-vault', '/vault');
  await capture('09-settings-security', '/settings?section=security');
  await capture('10-billing', '/billing');

  await context.close();

  const ownerContext = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const ownerPage = await ownerContext.newPage();
  await signIn(ownerPage, adminEmail, adminPassword);
  for (const [name, path] of [
    ['14-admin-overview', '/admin'],
    ['15-admin-support', '/admin/support?status=resolved'],
  ]) {
    await ownerPage.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
    await ownerPage.waitForTimeout(900);
    await ownerPage.screenshot({ path: `${out}/${name}.png` });
    console.log(`· ${name} ← ${path}`);
  }
  await ownerContext.close();
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
