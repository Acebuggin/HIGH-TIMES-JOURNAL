import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { createHmac } from 'node:crypto';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3100';
const OUT = 'docs/media/glass';
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass1234';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'owner@hightimestradings.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'OwnerPass1234';
const ADMIN_MFA_SECRET = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

function base32ToBuf(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const c of clean) {
    value = (value << 5) | alphabet.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totpNow(secret) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', base32ToBuf(secret)).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

const VIEWPORTS = {
  desktop1440: { width: 1440, height: 900 },
  laptop1280: { width: 1280, height: 800 },
  fhd1920: { width: 1920, height: 1080 },
  wuxga1920: { width: 1920, height: 1200 },
  qhd2560: { width: 2560, height: 1440 },
  tablet768: { width: 768, height: 1024 },
  mobile390: { width: 390, height: 844 },
};

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' });
const errors = [];
let checks = 0;

async function checkPage(page, name, path, viewportKey, theme = 'glacier') {
  const vp = VIEWPORTS[viewportKey];
  await page.setViewportSize(vp);
  await page.addInitScript((t) => {
    window.localStorage.setItem('htt.theme', t);
  }, theme);
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => {
    window.localStorage.setItem('htt.theme', t);
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.style.colorScheme = t === 'glacier' ? 'light' : 'dark';
  }, theme);
  await page.waitForTimeout(700);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) {
    errors.push(`OVERFLOW ${name} (${theme} ${viewportKey}): scrollWidth > innerWidth`);
  }
  await page.screenshot({ path: `${OUT}/${name}-${theme}-${viewportKey}.png` });
  checks += 1;
}

try {
  const publicCtx = await browser.newContext({ viewport: VIEWPORTS.desktop1440 });
  const pub = await publicCtx.newPage();
  pub.on('console', (m) => { if (m.type() === 'error') errors.push(`CONSOLE public: ${m.text()}`); });
  pub.on('pageerror', (e) => errors.push(`PAGEERROR public: ${e.message}`));

  await checkPage(pub, 'home', '/', 'desktop1440', 'glacier');
  await checkPage(pub, 'home', '/', 'fhd1920', 'midnight');
  await checkPage(pub, 'home', '/', 'qhd2560', 'glacier');
  await checkPage(pub, 'home', '/', 'tablet768', 'glacier');
  await checkPage(pub, 'home', '/', 'mobile390', 'glacier');
  await checkPage(pub, 'pricing', '/pricing', 'laptop1280', 'glacier');
  await checkPage(pub, 'markets', '/markets', 'desktop1440', 'glacier');
  await checkPage(pub, 'features', '/features', 'desktop1440', 'midnight');
  await checkPage(pub, 'demo', '/demo', 'wuxga1920', 'glacier');
  await checkPage(pub, 'help', '/help', 'desktop1440', 'glacier');

  // Verify interactive Help search
  await pub.getByLabel('Search help topics').fill('FIFO');
  const fifoVisible = await pub.getByText('How are partial fills reconstructed?').isVisible();
  if (!fifoVisible) errors.push('HELP_SEARCH: FIFO query did not show expected Q&A');
  checks += 1;
  await publicCtx.close();

  // Customer terminal captures
  const appCtx = await browser.newContext({ viewport: VIEWPORTS.desktop1440 });
  const app = await appCtx.newPage();
  app.on('console', (m) => { if (m.type() === 'error') errors.push(`CONSOLE app: ${m.text()}`); });
  app.on('pageerror', (e) => errors.push(`PAGEERROR app: ${e.message}`));

  await app.goto(`${BASE}/login`);
  await app.getByLabel('Email').fill(DEMO_EMAIL);
  await app.getByLabel('Password').fill(DEMO_PASSWORD);
  await app.getByRole('button', { name: 'Sign in' }).click();
  await app.waitForURL(/\/dashboard/, { timeout: 20_000 });

  await checkPage(app, 'dashboard', '/dashboard', 'desktop1440', 'glacier');
  await checkPage(app, 'dashboard', '/dashboard', 'fhd1920', 'midnight');
  await checkPage(app, 'dashboard', '/dashboard', 'qhd2560', 'glacier');
  await checkPage(app, 'dashboard', '/dashboard', 'tablet768', 'glacier');
  await checkPage(app, 'dashboard', '/dashboard', 'mobile390', 'midnight');
  await checkPage(app, 'calendar', '/calendar', 'desktop1440', 'glacier');
  await checkPage(app, 'ledger', '/ledger', 'laptop1280', 'glacier');
  await checkPage(app, 'analytics', '/analytics', 'desktop1440', 'glacier');
  await checkPage(app, 'analytics', '/analytics', 'desktop1440', 'midnight');
  await checkPage(app, 'vault', '/vault', 'desktop1440', 'glacier');
  await checkPage(app, 'accounts', '/accounts', 'desktop1440', 'glacier');
  await checkPage(app, 'playbook', '/playbook', 'desktop1440', 'glacier');
  await checkPage(app, 'review', '/review', 'desktop1440', 'glacier');
  await checkPage(app, 'settings', '/settings', 'desktop1440', 'glacier');
  await checkPage(app, 'billing', '/billing', 'desktop1440', 'glacier');
  await appCtx.close();

  // Admin captures
  const adminCtx = await browser.newContext({ viewport: VIEWPORTS.desktop1440 });
  const adm = await adminCtx.newPage();
  adm.on('console', (m) => { if (m.type() === 'error') errors.push(`CONSOLE admin: ${m.text()}`); });
  adm.on('pageerror', (e) => errors.push(`PAGEERROR admin: ${e.message}`));

  await adm.goto(`${BASE}/login`);
  await adm.getByLabel('Email').fill(ADMIN_EMAIL);
  await adm.getByLabel('Password').fill(ADMIN_PASSWORD);
  await adm.getByRole('button', { name: 'Sign in' }).click();
  await adm.waitForURL(/\/dashboard|\/login\/mfa/, { timeout: 20_000 });
  if (adm.url().includes('/login/mfa')) {
    await adm.getByLabel('Authentication code').fill(totpNow(ADMIN_MFA_SECRET));
    await adm.getByRole('button', { name: 'Verify and sign in' }).click();
    await adm.waitForURL(/\/dashboard|\/admin/, { timeout: 20_000 });
  }
  await checkPage(adm, 'admin', '/admin', 'desktop1440', 'glacier');
  await checkPage(adm, 'admin-customers', '/admin/customers', 'desktop1440', 'midnight');
  await checkPage(adm, 'admin-support', '/admin/support', 'desktop1440', 'glacier');
  await adminCtx.close();
} finally {
  await browser.close();
}

console.log(`VISUAL_QA_CHECKS=${checks} ERRORS=${errors.length}`);
for (const e of errors) console.error(e);
if (errors.length > 0) process.exit(1);
