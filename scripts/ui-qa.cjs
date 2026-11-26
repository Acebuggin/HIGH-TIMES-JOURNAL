/* Development QA harness. Loads the running Vite app in a plain Chromium
   window (no preload) so the browser demo store is used, then captures each
   main page for visual inspection. Not part of the shipped application. */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(process.cwd(), 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  ['command', 'Command Center'],
  ['calendar', 'Trading Calendar'],
  ['ledger', 'Trade Ledger'],
  ['performance', 'Performance Lab'],
  ['accounts', 'Firms & Accounts'],
  ['playbook', 'Playbook'],
  ['review', 'Review Room'],
  ['vault', 'Trade Vault'],
  ['import', 'Import Center'],
  ['settings', 'Control Panel'],
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    show: false,
    backgroundColor: '#070B12',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  const errors = [];
  const warnings = [];
  win.webContents.on('console-message', (event, legacyLevel, legacyMessage, line, sourceId) => {
    const level = event?.level ?? legacyLevel;
    const message = event?.message ?? legacyMessage;
    const isError = level === 'error' || level >= 3;
    const isWarning = level === 'warning' || level === 2;
    if (isError) errors.push(`${message} @ ${event?.sourceId ?? sourceId}:${event?.lineNumber ?? line}`);
    else if (isWarning) warnings.push(String(message));
  });
  win.webContents.on('render-process-gone', (_event, details) => {
    errors.push(`Renderer gone: ${details.reason}`);
  });

  try {
    await win.loadURL('http://127.0.0.1:5180');
    await wait(5000);

    await win.webContents.insertCSS('*,*::before,*::after{animation:none!important;transition:none!important}');
    const seeded = await win.webContents.executeJavaScript(
      `({ hasApi: Boolean(window.htt), trades: document.body.innerText.includes('trades'), title: document.title, innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio })`
    );
    console.log('[QA_SEED]', JSON.stringify(seeded));

    for (const [slug, label] of PAGES) {
      await win.webContents.executeJavaScript(`window.location.hash = '#/${slug}'`);
      await wait(slug === 'accounts' ? 3200 : 2200);
      const info = await win.webContents.executeJavaScript(
        `({ text: document.body.innerText.slice(0, 120).replace(/\\n/g, ' | '), buttons: document.querySelectorAll('button').length })`
      );
      await wait(120);
      const image = await win.webContents.capturePage();
      fs.writeFileSync(path.join(OUT, `${slug}.png`), image.toPNG());
      console.log(`[QA_PAGE] ${slug} (${label}) buttons=${info.buttons} text=${JSON.stringify(info.text)}`);
    }

    // Prop-firm connection dialog and the per-account trade entry point.
    await win.webContents.executeJavaScript(`window.location.hash = '#/accounts'`);
    await wait(2200);
    const openedConnect = await win.webContents.executeJavaScript(
      `(() => { const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Connect account'); if (btn) btn.click(); return Boolean(btn); })()`
    );
    await wait(900);
    const connectText = await win.webContents.executeJavaScript(
      `(document.querySelector('[role="dialog"]')?.innerText || '').slice(0, 260).replace(/\\n/g, ' | ')`
    );
    const connectImage = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, 'accounts-connect.png'), connectImage.toPNG());
    console.log('[QA_CONNECT]', JSON.stringify({ openedConnect, text: connectText }));

    await win.webContents.executeJavaScript(`window.location.hash = '#/accounts'`);
    await wait(1500);
    const tradeButtons = await win.webContents.executeJavaScript(
      `(() => { const buttons = [...document.querySelectorAll('button')].filter(b => b.textContent.trim().startsWith('Log a trade')); buttons.at(-1)?.click(); return buttons.length; })()`
    );
    await wait(900);
    const tradeFormText = await win.webContents.executeJavaScript(
      `(document.querySelector('[role="dialog"]')?.innerText || '').slice(0, 320).replace(/\\n/g, ' | ')`
    );
    const tradeImage = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, 'trade-firm.png'), tradeImage.toPNG());
    console.log('[QA_TRADE_FROM_ACCOUNT]', JSON.stringify({ tradeButtons, text: tradeFormText }));
    await win.webContents.executeJavaScript(`window.location.hash = '#/command'`);
    await wait(500);

    // A calendar day review page and the add-trade dialog for extra coverage.
    const day = await win.webContents.executeJavaScript(
      `(async () => { const mod = await import('/src/lib/api.ts'); const api = await mod.getApi(); const list = await api.listTrades(); return list[0] ? list[0].exitTime : null; })()`
    );
    if (day) {
      const dateKey = day.slice(0, 10);
      await win.webContents.executeJavaScript(`window.location.hash = '#/calendar/${dateKey}'`);
      await wait(1600);
      const image = await win.webContents.capturePage();
      fs.writeFileSync(path.join(OUT, 'day-review.png'), image.toPNG());
      console.log('[QA_PAGE] day-review', dateKey);
    }

    await win.webContents.executeJavaScript(`window.location.hash = '#/command'`);
    await wait(1400);
    await win.webContents.executeJavaScript(
      `(() => { const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim().includes('Add Trade')); if (btn) btn.click(); return Boolean(btn); })()`
    );
    await wait(1200);
    const dialogImage = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, 'add-trade.png'), dialogImage.toPNG());
    console.log('[QA_PAGE] add-trade');

    console.log('[QA_ERRORS]', JSON.stringify(errors.slice(0, 25)));
    console.log('[QA_WARNINGS]', JSON.stringify(warnings.slice(0, 15)));
  } catch (error) {
    console.error('[QA_FAIL]', error);
    app.exit(1);
    return;
  }

  app.quit();
});
