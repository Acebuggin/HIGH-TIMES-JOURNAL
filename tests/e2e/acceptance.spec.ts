import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { totpNow } from './totp';

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass1234';
const ADMIN_MFA_SECRET = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

/** The exact 27-column export written by the archived desktop journal. */
function legacyDesktopCsv(entryPrice: number, account: string, entryTime: string): string {
  const headers = [
    'Date',
    'Account',
    'Instrument',
    'Direction',
    'Contracts',
    'Entry Time',
    'Entry Price',
    'Exit Time',
    'Exit Price',
    'Points',
    'Ticks',
    'Gross P&L',
    'Fees',
    'Net P&L',
    'Broker P&L',
    'Risk ($)',
    'R Multiple',
    'Strategy',
    'Session',
    'Grade',
    'Emotion',
    'Quality',
    'Mistakes',
    'Tags',
    'Lessons',
    'Notes',
    'Reviewed',
  ];
  const exitTime = new Date(new Date(entryTime).getTime() + 30 * 60_000).toISOString();
  const row = [
    entryTime.slice(0, 10),
    account,
    'NQ',
    'long',
    '1',
    entryTime,
    String(entryPrice),
    exitTime,
    String(entryPrice + 25),
    '25',
    '100',
    '500',
    '4.20',
    '495.80',
    '495.80',
    '200',
    '2.48',
    'Opening drive',
    'New York',
    'A',
    'calm',
    '5',
    'Early entry',
    'model',
    'Wait for retest',
    'Legacy migration smoke test',
    'yes',
  ];
  return [headers.join(','), row.join(',')].join('\n');
}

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

const GALLERY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function uploadScreenshot(page: import('@playwright/test').Page, tradeId: string, caption: string) {
  const response = await page.request.post('/api/uploads', {
    multipart: {
      tradeId,
      category: 'entry',
      caption,
      file: { name: 'gallery-e2e.png', mimeType: 'image/png', buffer: GALLERY_PNG },
    },
  });
  expect(response.status()).toBe(201);
  const payload = (await response.json()) as { image: { id: string } };
  return payload.image.id;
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

  test('pricing offers a 14-day trial with no card and links to the synthetic demo', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.getByText(/14-day free trial/i).first()).toBeVisible();
    await expect(page.getByText(/no card required/i).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /demo/i }).first()).toHaveAttribute('href', '/demo');
    const demo = await page.request.get('/demo');
    expect(demo.status()).toBe(200);
    await page.goto('/demo');
    await expect(page.getByText(/synthetic/i).first()).toBeVisible();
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

  test('the collapsed contextual sidebar is removed from keyboard focus', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Collapse contextual sidebar' }).click();
    const sidebar = page.locator('#contextual-sidebar');
    await expect(sidebar).toHaveAttribute('aria-hidden', 'true');
    const focusable = await sidebar.locator('a').first().evaluate((link) => {
      (link as HTMLElement).focus();
      return document.activeElement === link;
    });
    expect(focusable).toBe(false);
  });

  test('deleting an account requires an explicit second confirmation', async ({ page }) => {
    await page.goto('/accounts');
    await page.getByRole('button', { name: /^Delete / }).first().click();
    await expect(page.getByRole('button', { name: /^Confirm delete / }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: /^Delete / }).first()).toBeVisible();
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

  test('signed financing, swap and funding save as credits or charges', async ({ page }) => {
    await page.goto('/ledger?new=1');
    await page.locator('#symbol').fill('NQ');
    await page.locator('#quantity').fill('1');
    await page.locator('#entryPrice').fill('18000');
    await page.locator('#exitPrice').fill('18010');
    await page.locator('#fees').fill('0');
    await page.locator('#financing').fill('-5');
    await page.locator('#swap').fill('-2');
    await page.locator('#funding').fill('-0.5');
    await page.getByRole('button', { name: 'Save trade' }).click();
    await page.waitForURL(/\/ledger\/[0-9a-f-]{36}\?created=1/, { timeout: 20_000 });
    await expect(page.getByText('+$207.50', { exact: true })).toBeVisible();

    // The same fields accept positive charges and reduce net P&L again.
    await page.getByRole('link', { name: 'Edit trade' }).click();
    await page.locator('#financing').fill('5');
    await page.locator('#swap').fill('2');
    await page.locator('#funding').fill('0.5');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.waitForURL(/updated=1/, { timeout: 20_000 });
    await expect(page.getByText('+$192.50', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Delete trade' }).click();
    await page.getByRole('button', { name: 'Confirm delete trade' }).click();
    await page.waitForURL(/\/ledger\?deleted=1/, { timeout: 20_000 });
    await expect(page.getByText('Trade deleted.')).toBeVisible();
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
    const baseImage = page.locator('img[src*="/api/files/"]').last();
    const baseSrc = await baseImage.getAttribute('src');
    expect(baseSrc).toBeTruthy();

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
    // The card renders the private thumbnail; the fullscreen viewer loads the
    // full-size annotated original. Both are signed, private, and distinct from the base image.
    const annotated = page.locator('img[src*="/api/files/"][alt*="Annotated"]').last();
    await expect(annotated).toBeVisible({ timeout: 25_000 });
    const annotatedSrc = await annotated.getAttribute('src');
    expect(annotatedSrc).toContain('/api/files/');
    expect(annotatedSrc).toContain('sig=');

    const annotatedRead = await page.request.get(annotatedSrc!);
    const baseRead = await page.request.get(baseSrc!);
    expect(annotatedRead.status()).toBe(200);
    expect(annotatedRead.headers()['content-type']).toMatch(/^image\//);
    expect((await annotatedRead.body()).equals(await baseRead.body())).toBe(false);
    const tamperedAnnotated = await page.request.get(
      annotatedSrc!.replace(/sig=[^&]+/, 'sig=not-a-signature')
    );
    expect(tamperedAnnotated.status()).toBe(403);

    const annotatedCard = annotated.locator('xpath=..');
    await annotatedCard.getByRole('button', { name: 'View full size' }).click({ force: true });
    const annotatedViewer = page.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(annotatedViewer).toBeVisible();
    await expect(annotatedViewer.locator('img')).toHaveAttribute('alt', /Annotated/);
    const viewerSrc = await annotatedViewer.locator('img').getAttribute('src');
    expect(viewerSrc).toContain('/api/files/');
    expect(viewerSrc).toContain('sig=');
    expect(viewerSrc).not.toBe(baseSrc);
    const viewerRead = await page.request.get(viewerSrc!);
    expect(viewerRead.status()).toBe(200);
    expect(viewerRead.headers()['content-type']).toMatch(/^image\//);
    expect((await viewerRead.body()).equals(await baseRead.body())).toBe(false);
    const tamperedViewer = await page.request.get(
      viewerSrc!.replace(/sig=[^&]+/, 'sig=not-a-signature')
    );
    expect(tamperedViewer.status()).toBe(403);
    await page.getByRole('button', { name: 'Close viewer' }).click();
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
    await page.locator('input[type=file]').first().setInputFiles(file);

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
    await page.locator('input[type=file]').first().setInputFiles(file);
    await expect(page.getByText('0 trades', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('1 duplicates')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import 0 trades' })).toBeDisabled();
    await page.getByRole('button', { name: 'Discard' }).click();

    await batchRow.getByRole('button', { name: 'Reverse' }).click();
    await page.waitForURL(/reversed=1/);
    await expect(page.getByText(/1 trade\(s\) removed from the reversed batch/)).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: filename }).getByText('reversed', { exact: true })).toBeVisible();
  });

  test('a legacy desktop export is inspected locally, consented to, committed and rolled back', async ({ page }) => {
    const filename = `e2e-legacy-${Date.now()}.csv`;
    const entryPrice = 18000 + (Date.now() % 400);
    const csv = legacyDesktopCsv(entryPrice, 'Legacy Funded', '2026-12-01T15:00:00.000Z');
    const file = { name: filename, mimeType: 'text/csv', buffer: Buffer.from(csv) };
    let analyzeRequests = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/import/analyze')) analyzeRequests += 1;
    });

    await page.goto('/import/legacy');
    await page.locator('input[type=file]').setInputFiles(file);

    // Selecting the file only reads it locally; the upload is an explicit step.
    await expect(page.getByText(filename)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Desktop export detected')).toBeVisible();
    await expect(page.getByText('Nothing has been uploaded yet.')).toBeVisible();
    const previewButton = page.getByRole('button', { name: 'Preview on server' });
    await expect(previewButton).toBeDisabled();
    expect(analyzeRequests).toBe(0);

    await page.locator('#legacy-consent').check();
    await expect(previewButton).toBeEnabled();
    await previewButton.click();
    await expect.poll(() => analyzeRequests).toBe(1);

    await expect(page.getByText('Validated preview')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('1 trades', { exact: true })).toBeVisible();
    await expect(page.getByText('0 duplicates', { exact: true })).toBeVisible();
    const accountMapping = page.getByLabel('Destination for Legacy Funded');
    await expect(accountMapping).toBeVisible();

    // Routing a source account invalidates the preview until it is re-validated.
    await accountMapping.selectOption({ label: 'Personal Futures' });
    await expect(page.getByRole('button', { name: 'Import 1 trade' })).toBeDisabled();
    await page.getByRole('button', { name: 'Refresh preview with this mapping' }).click();
    await expect(page.getByRole('button', { name: 'Import 1 trade' })).toBeEnabled({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Import 1 trade' }).click();
    await expect(page.getByText('Migration committed')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/1 trade imported/)).toBeVisible();

    await page.getByRole('button', { name: 'Roll back this import' }).click();
    await page.waitForURL(/\/import\/legacy\?reversed=1/);
    await expect(page.getByText('Migration rolled back')).toBeVisible();
    await expect(page.getByText(/1 trade removed/)).toBeVisible();
  });

  test('a legacy re-upload is shown as a duplicate and writes nothing', async ({ page }) => {
    const filename = `e2e-legacy-dup-${Date.now()}.csv`;
    const entryPrice = 19000 + (Date.now() % 400);
    const csv = legacyDesktopCsv(entryPrice, 'Legacy Duplicate', '2026-12-02T16:00:00.000Z');
    const file = { name: filename, mimeType: 'text/csv', buffer: Buffer.from(csv) };

    await page.goto('/import/legacy');
    await page.locator('input[type=file]').setInputFiles(file);
    await page.locator('#legacy-consent').check();
    await page.getByRole('button', { name: 'Preview on server' }).click();
    await expect(page.getByText('Validated preview')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Import 1 trade' }).click();
    await expect(page.getByText('Migration committed')).toBeVisible({ timeout: 20_000 });

    // The same export can be retried: the trade already exists, so the preview
    // reports it as a duplicate and the Import button is disabled.
    await page.locator('input[type=file]').setInputFiles(file);
    await page.locator('#legacy-consent').check();
    await page.getByRole('button', { name: 'Preview on server' }).click();
    await expect(page.getByText('1 duplicates', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Import 0 trades' })).toBeDisabled();

    // Clean up through Import Center, which also confirms the batch is reversible.
    await page.goto('/import');
    const batchRow = page.getByRole('row').filter({ hasText: filename });
    await expect(batchRow).toBeVisible();
    await batchRow.getByRole('button', { name: 'Reverse' }).click();
    await page.waitForURL(/reversed=1/);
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

test.describe('ledger tools', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, DEMO_EMAIL, DEMO_PASSWORD);
  });

  test('search, strategy, result and date filters narrow the ledger, and sorting reorders it', async ({ page }) => {
    const table = page.getByRole('table', { name: 'Trade ledger' });
    const rows = table.locator('tbody tr');
    const nets = table.locator('td[data-col="netPnl"]');

    await page.goto('/ledger');
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(5);

    // Free-text search reaches tags and journal text, not only the symbol.
    await page.getByLabel('Search').fill('needs work');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page).toHaveURL(/[?&]q=needs/);
    await expect(rows.first()).toBeVisible();
    const taggedCount = await rows.count();
    expect(taggedCount).toBeGreaterThan(0);
    expect(taggedCount).toBeLessThan(18);
    await expect(page.getByText(/filter(s)?/).first()).toBeVisible();

    // A symbol search is exact and can narrow to one row.
    await page.getByLabel('Search').fill('EURUSD');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(rows).toHaveCount(1);
    await expect(table.locator('td[data-col="symbol"]')).toHaveText('EURUSD');

    // No matches is an explicit empty state, not stale rows.
    await page.getByLabel('Search').fill('no-such-trade-xyz');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText('No trades match these filters')).toBeVisible();
    await expect(rows).toHaveCount(0);

    // Strategy filtering is server-side and preserved in the URL.
    await page.goto('/ledger');
    await page.locator('#strategy-filter').selectOption({ label: 'London breakout' });
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page).toHaveURL(/strategy=/);
    const strategyCells = table.locator('td[data-col="strategy"]');
    await expect(strategyCells.first()).toBeVisible();
    const strategyRows = await strategyCells.count();
    for (let index = 0; index < strategyRows; index += 1) {
      await expect(strategyCells.nth(index)).toHaveText('London breakout');
    }

    // Result filtering uses the effective net P&L, including overrides.
    await page.goto('/ledger?result=loss');
    await expect(nets.first()).toBeVisible();
    const losses = await nets.count();
    expect(losses).toBeGreaterThan(0);
    for (let index = 0; index < losses; index += 1) {
      expect((await nets.nth(index).innerText()).trim().startsWith('-')).toBe(true);
    }

    // Date filtering applies to the close date in the customer's timezone.
    await page.goto('/ledger?from=2026-11-03&to=2026-11-05');
    await expect(rows).toHaveCount(5);

    // Sorting by effective P&L is what the table and CSV both use.
    await page.goto('/ledger?sort=pnl_desc');
    await expect(nets.first()).toHaveText(/^\+/);
    await page.goto('/ledger?sort=pnl_asc');
    await expect(nets.first()).toHaveText(/^-/);

    // Column headers are sort controls too.
    await page.goto('/ledger');
    await page.getByRole('columnheader', { name: 'Net' }).getByRole('link').click();
    await expect(page).toHaveURL(/sort=pnl_desc/);
  });

  test('columns can be hidden and the choice survives a reload', async ({ page }) => {
    await page.goto('/ledger');
    await expect(page.getByRole('columnheader', { name: 'Grade' })).toBeVisible();

    await page.locator('summary', { hasText: 'Columns' }).click();
    await page.getByLabel('Show Grade column').uncheck();
    await expect(page.getByRole('columnheader', { name: 'Grade' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Strategy' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('table', { name: 'Trade ledger' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Grade' })).toHaveCount(0);

    // Restore the default so later runs see the full ledger.
    await page.locator('summary', { hasText: 'Columns' }).click();
    await page.getByLabel('Show Grade column').check();
    await expect(page.getByRole('columnheader', { name: 'Grade' })).toBeVisible();
  });

  test('selected trades export as CSV and can be bulk reviewed and restored', async ({ page }) => {
    const table = page.getByRole('table', { name: 'Trade ledger' });
    const rows = table.locator('tbody tr');

    await page.goto('/ledger');
    await expect(rows.first()).toBeVisible();
    const firstSymbol = (await rows.nth(0).locator('td[data-col="symbol"]').innerText()).trim();
    const secondSymbol = (await rows.nth(1).locator('td[data-col="symbol"]').innerText()).trim();
    const firstHref = await rows.nth(0).locator('a[href^="/ledger/"]').getAttribute('href');
    expect(firstHref).toMatch(/\/ledger\/[0-9a-f-]{36}/);

    await rows.nth(0).getByRole('checkbox').check();
    await rows.nth(1).getByRole('checkbox').check();
    await expect(page.getByText('2 selected', { exact: true })).toBeVisible();

    // Exporting a selection downloads only those rows, in the shown order.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Export selected' }).click();
    const download = await downloadPromise;
    const csvPath = await download.path();
    expect(csvPath).toBeTruthy();
    const csv = readFileSync(csvPath!, 'utf8');
    const dataLines = csv.split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
    expect(dataLines).toHaveLength(3);
    const symbolIndex = dataLines[0]!.split(',').indexOf('symbol');
    expect(symbolIndex).toBeGreaterThanOrEqual(0);
    const exported = dataLines.slice(1).map((line) => line.split(',')[symbolIndex]!.replaceAll('"', ''));
    expect(exported).toEqual([firstSymbol, secondSymbol]);

    // Bulk review works on the selection and returns to the same ledger.
    await page.getByRole('button', { name: 'Mark reviewed' }).click();
    await expect(page).toHaveURL(/reviewed=2/);
    await expect(page.getByText('2 trades marked as reviewed.')).toBeVisible();

    await page.goto(firstHref!);
    await expect(page.getByText('Reviewed', { exact: true }).first()).toBeVisible();

    // Restore the demo data by marking the same two rows unreviewed.
    await page.goto('/ledger');
    await rows.nth(0).getByRole('checkbox').check();
    await rows.nth(1).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Mark unreviewed' }).click();
    await expect(page).toHaveURL(/state=unreviewed/);
    await expect(page.getByText('2 trades marked as unreviewed.')).toBeVisible();

    // The filter-aware export endpoint applies the same loss filter as the table.
    const lossExport = await page.request.get('/api/export?result=loss');
    expect(lossExport.status()).toBe(200);
    const lossCsv = await lossExport.text();
    const lossLines = lossCsv.split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
    const netIndex = lossLines[0]!.split(',').indexOf('net_pnl');
    expect(netIndex).toBeGreaterThanOrEqual(0);
    expect(lossLines.length).toBeGreaterThan(1);
    for (const line of lossLines.slice(1)) {
      const value = Number(line.split(',')[netIndex]);
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeLessThan(0);
    }
  });
});

test.describe('private screenshot gallery', () => {
  test('the owner edits a caption and reorders screenshots inside a trade', async ({ page }) => {
    await signIn(page, DEMO_EMAIL, DEMO_PASSWORD);
    await page.goto('/ledger');
    const tradeHref = await page.locator('a[href^="/ledger/"]').first().getAttribute('href');
    expect(tradeHref).toMatch(/\/ledger\/[0-9a-f-]{36}/);
    const tradeId = tradeHref!.split('/').pop()!;
    const stamp = Date.now();
    const captionA = `Gallery caption A ${stamp}`;
    const captionB = `Gallery caption B ${stamp}`;
    const updatedCaption = `Reviewed gallery caption ${stamp}`;
    let firstId: string | null = null;
    let secondId: string | null = null;

    try {
      firstId = await uploadScreenshot(page, tradeId, captionA);
      secondId = await uploadScreenshot(page, tradeId, captionB);
      await page.goto('/vault');

      const firstCard = page.locator(`[data-image-id="${firstId}"]`);
      const secondCard = page.locator(`[data-image-id="${secondId}"]`);
      await expect(firstCard).toBeVisible();
      await expect(secondCard).toBeVisible();
      const order = () =>
        page
          .locator('[data-image-id]')
          .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-image-id')));
      const before = await order();
      expect(before.indexOf(firstId)).toBeLessThan(before.indexOf(secondId));

      // Caption editing goes through the existing owner-scoped PATCH route.
      await firstCard.locator('button[aria-haspopup="dialog"]').click();
      const dialog = page.getByRole('dialog', { name: 'Screenshot viewer' });
      await expect(dialog.getByText(captionA).first()).toBeVisible();
      await dialog.getByRole('button', { name: 'Edit caption' }).click();
      await dialog.getByLabel('Screenshot caption').fill(updatedCaption);
      const captionPatch = page.waitForResponse(
        (response) => response.url().includes(`/api/uploads/${firstId}`) && response.request().method() === 'PATCH'
      );
      await dialog.getByRole('button', { name: 'Save caption' }).click();
      expect((await captionPatch).status()).toBe(200);
      await expect(dialog.getByText(updatedCaption).first()).toBeVisible();
      await dialog.getByRole('button', { name: 'Close viewer' }).click();
      await expect(firstCard.locator('img')).toHaveAttribute('alt', updatedCaption);

      // The second upload starts after the first; move it earlier in the trade.
      await secondCard.hover();
      const orderPatch = page.waitForResponse(
        (response) => response.url().includes('/api/uploads/') && response.request().method() === 'PATCH'
      );
      await secondCard.getByRole('button', { name: 'Move screenshot earlier' }).click();
      expect((await orderPatch).status()).toBe(200);
      await expect
        .poll(async () => {
          const ids = await order();
          return ids.indexOf(secondId!) < ids.indexOf(firstId!);
        })
        .toBe(true);

      // Both the new order and the caption survive a full reload.
      await page.reload();
      const persisted = await order();
      expect(persisted.indexOf(secondId)).toBeLessThan(persisted.indexOf(firstId));
      await expect(page.locator(`[data-image-id="${firstId}"] img`)).toHaveAttribute('alt', updatedCaption);
    } finally {
      if (firstId) await page.request.delete(`/api/uploads/${firstId}`);
      if (secondId) await page.request.delete(`/api/uploads/${secondId}`);
    }
  });

  test('a read-only account can view a caption but cannot edit or reorder it', async ({ page }) => {
    await register(page, `e2e-gallery-ro-${Date.now()}@example.test`);
    await page.goto('/accounts');
    await page.locator('#name').fill('Read-only gallery');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL(/\/accounts\?saved=1/);

    await page.goto('/ledger?new=1');
    await page.locator('#symbol').fill('NQ');
    await page.locator('#quantity').fill('1');
    await page.locator('#entryPrice').fill('18000');
    await page.locator('#exitPrice').fill('18010');
    await page.getByRole('button', { name: 'Save trade' }).click();
    await page.waitForURL(/\/ledger\/[0-9a-f-]{36}\?created=1/);
    const tradeId = new URL(page.url()).pathname.split('/').pop()!;
    const caption = 'Read-only gallery chart';
    const imageId = await uploadScreenshot(page, tradeId, caption);

    // Let the fixture membership lapse; the journal becomes read-only.
    await page.goto('/billing');
    await page.getByRole('button', { name: 'Activate monthly (test)' }).click();
    await page.waitForURL(/activated=1/);
    await page.getByRole('button', { name: 'Cancel membership' }).click();
    await page.waitForURL(/canceled=1/);
    await page.getByRole('button', { name: 'Simulate period end (test)' }).click();
    await page.waitForURL(/expired=1/);

    await page.goto('/vault');
    const card = page.locator(`[data-image-id="${imageId}"]`);
    await expect(card).toBeVisible();
    await expect(page.getByText(/Read-only mode/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit caption' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Move screenshot earlier' })).toHaveCount(0);

    await card.locator('button[aria-haspopup="dialog"]').click();
    const dialog = page.getByRole('dialog', { name: 'Screenshot viewer' });
    await expect(dialog.getByText(caption).first()).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Edit caption' })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Move earlier' })).toHaveCount(0);

    const rejected = await page.request.patch(`/api/uploads/${imageId}`, {
      data: { caption: 'hijacked read-only caption' },
    });
    expect(rejected.status()).toBe(403);
    await expect(dialog.getByText(caption).first()).toBeVisible();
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
