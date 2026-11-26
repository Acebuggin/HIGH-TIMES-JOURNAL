/* Focused runtime QA for the routes and dialogs that are hard to verify from
   static screenshots. Development-only. */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(process.cwd(), 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    backgroundColor: '#070B12',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  const errors = [];
  win.webContents.on('console-message', (event, level, message) => {
    const lv = event?.level ?? level;
    if (lv === 'error' || lv >= 3) errors.push(String(event?.message ?? message));
  });

  try {
    await win.loadURL('http://127.0.0.1:5180/#/calendar/2026-11-25');
    await wait(3500);
    console.log('[ROUTE]', JSON.stringify(await win.webContents.executeJavaScript(
      `({ hash: location.hash, heading: document.querySelector('h1')?.innerText, hasTextarea: Boolean(document.querySelector('textarea')), text: document.body.innerText.slice(200, 460).replace(/\\n/g, ' | ') })`
    )));
    fs.writeFileSync(path.join(OUT, 'day-review.png'), (await win.webContents.capturePage()).toPNG());

    await win.webContents.executeJavaScript(`window.location.hash = '#/command'`);
    await wait(2200);
    const clicked = await win.webContents.executeJavaScript(
      `(() => { const buttons = [...document.querySelectorAll('button')]; const target = buttons.find(b => b.innerText.trim() === 'Add Trade'); if (!target) return { found: false, labels: buttons.map(b => b.innerText.trim()).filter(Boolean).slice(0, 30) }; target.click(); return { found: true }; })()`
    );
    console.log('[CLICK]', JSON.stringify(clicked));
    await wait(1400);
    console.log('[DIALOG]', JSON.stringify(await win.webContents.executeJavaScript(
      `({ dialog: Boolean(document.querySelector('[role="dialog"]')), text: document.querySelector('[role="dialog"]')?.innerText.slice(0, 240).replace(/\\n/g, ' | ') ?? null })`
    )));
    fs.writeFileSync(path.join(OUT, 'add-trade.png'), (await win.webContents.capturePage()).toPNG());

    console.log('[ERRORS]', JSON.stringify(errors.slice(0, 10)));
  } catch (error) {
    console.error('[FAIL]', error);
    app.exit(1);
    return;
  }
  app.quit();
});
