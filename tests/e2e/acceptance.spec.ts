import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { totpNow } from './totp';

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass1234';
const ADMIN_MFA_SECRET = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

async function signIn(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/dashboard|\/login\/mfa/, { timeout: 20_000 });
  if (page.url().includes('/login/mfa')) {
    await page.getByLabel('Authentication code').fill(totpNow(ADMIN_MFA_SECRET));
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
  }
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

test.describe('public site', () => {
  test('homepage renders the product and pricing', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/HIGH TIMES/i);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /pricing/i }).first().click();
    await expect(page).toHaveURL(/\/pricing/);
    await expect(page.getByText(/\$5/).first()).toBeVisible();
    await expect(page.getByText(/\$35/).first()).toBeVisible();
  });

  test('an unauthenticated visitor is redirected away from the terminal', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('pricing offers a 14-day trial with no card and the demo is gone', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByText(/14-day free trial/i).first()).toBeVisible();
    await expect(page.getByText(/no card required/i).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /demo/i })).toHaveCount(0);
    expect((await page.request.get('/demo')).status()).toBe(404);
  });
});

async function register(page: import('@playwright/test').Page, email: string) {
  await page.goto('/register');
  await page.locator('#displayName').fill('E2E Trader');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill('E2e-Trader-2026x');
  await page.getByRole('button', { name: /create|register|start/i }).first().click();
  await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
}

test.describe('registration', () => {
  test('a new customer can create an account and reach the journal', async ({ page }) => {
    await register(page, `e2e-${Date.now()}@example.test`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // A brand-new account gets full access for 14 days without a card.
    await page.goto('/billing');
    await expect(page.getByText('14-day free trial').first()).toBeVisible();
    await expect(page.getByText(/No card is on file/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activate monthly (test)' })).toBeVisible();
  });
});

test.describe('customer journey', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, DEMO_EMAIL, DEMO_PASSWORD);
  });

  test('the command center shows the journal summary and recent trades', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/good (morning|afternoon|evening)/i);
    await expect(page.getByText(/closed trades/i)).toBeVisible();
    await expect(page.getByText('NQ').first()).toBeVisible();
  });

  test('the ledger lists trades and opens a trade detail', async ({ page }) => {
    await page.goto('/ledger');
    await expect(page.getByRole('heading', { name: 'Trade Ledger' })).toBeVisible();
    const tradeLink = page.locator('a[href^="/ledger/"]').first();
    await expect(tradeLink).toBeVisible();
    const href = await tradeLink.getAttribute('href');
    expect(href).toMatch(/\/ledger\/[0-9a-f-]{36}/);
    await page.goto(href!);
    await expect(page).toHaveURL(/\/ledger\/[0-9a-f-]{36}/);
    await expect(page.getByText(/gross|net p&l/i).first()).toBeVisible();
  });

  test('calendar, analytics and vault render with real data', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/analytics');
    await expect(page.getByText(/profit factor/i).first()).toBeVisible();
    await page.goto('/vault');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('billing shows the two plans and the active membership', async ({ page }) => {
    await page.goto('/billing');
    await expect(page.getByText(/\$5/).first()).toBeVisible();
    await expect(page.getByText('active', { exact: false }).first()).toBeVisible();
  });

  test('sessions lists the current device', async ({ page }) => {
    await page.goto('/sessions');
    await expect(page.getByText(/this device/i)).toBeVisible();
  });

  test('a customer cannot open the owner console', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('a screenshot uploads into private storage', async ({ page }) => {
    await page.goto('/ledger');
    await page.locator('a[href^="/ledger/"]').first().click();
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const uploadResponse = page
      .waitForResponse((response) => response.url().includes('/api/uploads') && response.request().method() === 'POST', {
        timeout: 20_000,
      })
      .catch(() => null);
    await page.locator('input[type=file]').setInputFiles({ name: 'e2e-shot.png', mimeType: 'image/png', buffer: png });
    const response = await uploadResponse;
    // Surface the server's answer instead of only a missing image. Do not read
    // the body on success; Playwright can wait forever on a consumed upload
    // response even after the server has answered.
    expect(response, 'no upload request was sent').not.toBeNull();
    const uploadStatus = response!.status();
    const uploadBody =
      uploadStatus === 201
        ? ''
        : await Promise.race([
            response!.text(),
            new Promise<string>((resolve) => setTimeout(() => resolve('(body unavailable)'), 2000)),
          ]);
    expect(uploadStatus, `upload response: ${uploadBody}`).toBe(201);
    const uploaded = page.locator('img[src*="/api/files/"]').first();
    await expect(uploaded).toBeVisible({ timeout: 25_000 });

    // The object is private: its exact signed URL works, a tampered signature does not.
    const signed = await uploaded.getAttribute('src');
    expect(signed).toBeTruthy();
    const privateRead = await page.request.get(signed!);
    expect(privateRead.status()).toBe(200);
    expect(privateRead.headers()['content-type']).toMatch(/^image\//);
    const tampered = await page.request.get(signed!.replace(/sig=[^&]+/, 'sig=not-a-signature'));
    expect(tampered.status()).toBe(403);

    // Fullscreen viewer and zoom. The toolbar is revealed on card hover; force
    // the click so this test is about the viewer, not pointer choreography.
    await page.getByRole('button', { name: 'View full size' }).first().click({ force: true });
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.getByText('125%')).toBeVisible();
    await page.getByRole('button', { name: 'Close viewer' }).click();

    // Persistence and the account-wide gallery.
    await page.reload();
    await expect(page.locator('img[src*="/api/files/"]').first()).toBeVisible({ timeout: 25_000 });
    await page.goto('/vault');
    await expect(page.locator('img[src*="/api/files/"]').first()).toBeVisible();
  });

  test('a screenshot annotation is drawn and saved as a new image', async ({ page }) => {
    await page.goto('/ledger');
    await page.locator('a[href^="/ledger/"]').first().click();

    // Use a real-sized chart so the drawing surface has usable dimensions.
    const png = readFileSync('docs/media/00-home.png');
    const upload = page.waitForResponse(
      (response) => response.url().includes('/api/uploads') && response.request().method() === 'POST',
      { timeout: 30_000 }
    );
    await page.locator('input[type=file]').setInputFiles({ name: 'annotation-base.png', mimeType: 'image/png', buffer: png });
    expect((await upload).status()).toBe(201);
    await page.reload();
    await expect(page.locator('img[src*="/api/files/"]').first()).toBeVisible({ timeout: 25_000 });

    // Attachments are ordered oldest first, so the newest upload is last.
    await page.getByRole('button', { name: 'View full size' }).last().click({ force: true });
    const dialog = page.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Annotate' }).click();
    const canvas = dialog.locator('canvas');
    await expect(canvas).toBeVisible();
    await page.waitForFunction(() => {
      const element = document.querySelector('div[role=dialog] canvas') as HTMLCanvasElement | null;
      return Boolean(element && element.width > 100 && element.height > 100);
    });
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + 20, box!.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + 80, box!.y + 60, { steps: 6 });
    await page.mouse.up();

    const saved = page.waitForResponse(
      (response) => response.url().includes('/api/uploads') && response.request().method() === 'POST',
      { timeout: 30_000 }
    );
    await page.getByRole('button', { name: 'Save annotation' }).click();
    expect((await saved).status()).toBe(201);
    await expect(dialog).toBeHidden({ timeout: 15_000 });

    await page.reload();
    await expect(page.locator('input[type=file]')).toBeAttached();
    const annotated = page.locator('img[src*="/api/files/"][alt*="Annotated"]');
    await expect(annotated.first()).toBeVisible({ timeout: 25_000 });
  });

  test('a customer can enrol and disable TOTP two-factor', async ({ page }) => {
    await page.goto('/settings?section=security');
    await page.getByRole('button', { name: 'Set up two-factor' }).click();
    await page.waitForURL(/mfa=started/);

    const secret = (await page.locator('p.break-all.font-mono').first().innerText()).trim();
    expect(secret.length).toBeGreaterThan(15);
    await page.locator('#mfaCode').fill(totpNow(secret));
    await page.getByRole('button', { name: 'Confirm and enable' }).click();
    await page.waitForURL(/mfa=enabled/);

    await expect(page.getByText('Enabled').first()).toBeVisible();
    await expect(page.getByText(/Save these recovery codes/)).toBeVisible();

    // Turn it off again so the seeded demo account stays repeatable. The next
    // 30-second step is accepted by the drift window and is not a replay.
    await page.getByPlaceholder('Current password').fill(DEMO_PASSWORD);
    await page.getByPlaceholder('123456 or recovery code').fill(totpNow(secret, Date.now() + 30_000));
    await page.getByRole('button', { name: 'Disable two-factor' }).click();
    await page.waitForURL(/mfa=disabled/);
  });

  test('the calendar day panel lists the selected day\u2019s trades', async ({ page }) => {
    await page.goto('/calendar?month=2026-11');
    await page.locator('a[href="/calendar?month=2026-11&date=2026-11-03"]').click();
    await expect(page).toHaveURL(/date=2026-11-03/);
    await expect(page.getByText('Tuesday, November 3, 2026')).toBeVisible();
    await expect(page.getByText(/2 trades \u00b7/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /NQ [LS]/ })).toHaveCount(2);
    await expect(page.getByText(/No review for this day/)).toBeVisible();
  });

  test('a CSV import analyzes, previews, commits, rejects the duplicate and reverses', async ({ page }) => {
    const filename = `e2e-import-${Date.now()}.csv`;
    const entryPrice = 18000 + (Date.now() % 400);
    const csv = [
      'Symbol,Side,Quantity,Entry Price,Exit Price,Entry Time,Exit Time,Fees',
      `NQ,Long,3,${entryPrice},${entryPrice + 25},2026-11-26T15:00:00Z,2026-11-26T15:45:00Z,2.40`,
    ].join('\n');
    const file = { name: filename, mimeType: 'text/csv', buffer: Buffer.from(csv) };

    await page.goto('/import');
    await page.locator('input[type=file]').setInputFiles(file);

    // The file is detected, mapped without manual intervention, and previewed.
    await expect(page.getByText(filename)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Generic futures CSV').first()).toBeVisible();
    await expect(page.getByText('trades', { exact: true })).toBeVisible();
    await expect(page.getByText('Entry price', { exact: true })).toBeVisible();
    await expect(page.locator('input[aria-label="Column for Entry price"]')).toHaveValue('Entry Price');
    await expect(page.getByText('1 trades')).toBeVisible();
    const commitButton = page.getByRole('button', { name: 'Import 1 trade' });
    await expect(commitButton).toBeEnabled();

    // Save the detected mapping, apply it to the preview, then remove it again.
    const templateName = `E2E mapping ${Date.now()}`;
    await page.getByLabel('Mapping template name').fill(templateName);
    await page.getByRole('button', { name: 'Save mapping' }).click();
    await expect(page.getByText(templateName, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    await page.getByLabel('Saved mapping').selectOption({ label: `${templateName} (trades)` });
    await expect(page.getByText('1 trades')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: `Delete mapping ${templateName}` }).click();
    await expect(page.getByText(templateName, { exact: true })).toHaveCount(0);

    await commitButton.click();
    await expect(page.getByText('Import complete')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/1 trade created/)).toBeVisible();
    const batchRow = page.getByRole('row').filter({ hasText: filename });
    await expect(batchRow).toBeVisible();
    await expect(batchRow.getByText('committed', { exact: true })).toBeVisible();

    // A second delivery of the same rows is rejected before anything is written.
    await page.locator('input[type=file]').setInputFiles(file);
    await expect(page.getByText('0 trades', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('1 duplicates')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import 0 trades' })).toBeDisabled();
    await page.getByRole('button', { name: 'Discard' }).click();

    await batchRow.getByRole('button', { name: 'Reverse' }).click();
    await page.waitForURL(/reversed=1/);
    await expect(page.getByText(/1 trade\(s\) removed from the reversed batch/)).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: filename }).getByText('reversed', { exact: true })).toBeVisible();
  });

  test('export returns a CSV and a complete JSON archive', async ({ page }) => {
    const response = await page.request.get('/api/export');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/csv');
    const body = await response.text();
    expect(body).toMatch(/symbol/i);
    expect(body).toContain('NQ');

    const jsonResponse = await page.request.get('/api/export?format=json');
    expect(jsonResponse.status()).toBe(200);
    expect(jsonResponse.headers()['content-type']).toContain('application/json');
    const archive = (await jsonResponse.json()) as {
      format: string;
      trades: unknown[];
      screenshots: unknown[];
      profile: { email: string };
    };
    expect(archive.format).toBe('high-times-tradings-export');
    expect(archive.profile.email).toBe(DEMO_EMAIL);
    expect(Array.isArray(archive.trades)).toBe(true);
    expect(Array.isArray(archive.screenshots)).toBe(true);
    expect(JSON.stringify(archive)).not.toContain('passwordHash');
  });
});

test.describe('billing lifecycle', () => {
  test('fixture membership cancels, expires and becomes read-only', async ({ page }) => {
    await register(page, `e2e-billing-${Date.now()}@example.test`);
    await page.goto('/billing');
    await expect(page.getByText('14-day free trial').first()).toBeVisible();

    await page.getByRole('button', { name: 'Activate monthly (test)' }).click();
    await page.waitForURL(/activated=1/);
    await expect(page.getByText('Test subscription activated.')).toBeVisible();
    await expect(page.getByText(/\$5/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Cancel membership' }).click();
    await page.waitForURL(/canceled=1/);
    await expect(page.getByText('Cancellation scheduled')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume membership' })).toBeVisible();

    await page.getByRole('button', { name: 'Simulate period end (test)' }).click();
    await page.waitForURL(/expired=1/);
    await expect(page.getByText('Test membership expired')).toBeVisible();
    await expect(page.getByText('expired', { exact: true }).first()).toBeVisible();

    await page.goto('/dashboard');
    await expect(page.getByText('Read-only mode').first()).toBeVisible();
    await page.goto('/import');
    await expect(page.getByText('Importing requires an active membership.')).toBeVisible();
  });
});

test.describe('owner console', () => {
  test('the owner sees revenue, customers and operations', async ({ page }) => {
    await signIn(
      page,
      process.env.ADMIN_EMAIL ?? 'owner@hightimestradings.local',
      process.env.ADMIN_PASSWORD ?? 'OwnerPass1234'
    );
    await page.goto('/admin');
    await expect(page.getByText(/MRR/i).first()).toBeVisible();
    await expect(page.getByText(/active subscribers/i).first()).toBeVisible();
    await page.goto('/admin/customers');
    await expect(page.getByText(DEMO_EMAIL)).toBeVisible();
    await page.goto('/admin/ops');
    await expect(page.getByText(/database/i).first()).toBeVisible();

    // A contact message reaches the support inbox and can be answered there.
    const subject = `E2E support ${Date.now()}`;
    await page.goto('/contact');
    await page.locator('#name').fill('Owner test');
    await page.locator('#email').fill('owner@hightimestradings.local');
    await page.locator('#subject').fill(subject);
    await page.locator('#message').fill('Please confirm the support inbox routes replies.');
    await page.getByRole('button', { name: 'Send message' }).click();
    await page.waitForURL(/sent=1/);

    await page.goto('/admin/support');
    await expect(page.getByText(subject)).toBeVisible();
    await page.getByPlaceholder(/Reply to/).first().fill('Confirmed: this reply was sent from the admin inbox.');
    await page.getByRole('button', { name: 'Send reply' }).first().click();
    await expect(page.getByText(/Reply (sent|saved)/)).toBeVisible({ timeout: 20_000 });
    await page.goto('/admin/support?status=resolved');
    await expect(page.getByText(subject)).toBeVisible();
  });
});
