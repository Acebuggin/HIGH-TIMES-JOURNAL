/* Final layout pass: loads each page directly so a hidden window cannot
   capture the previous route. Development-only. */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(process.cwd(), 'screenshots');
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

  for (const [slug, heading] of [
    ['accounts', 'Account Center'],
    ['performance', 'Performance Lab'],
    ['review', 'Review Room'],
    ['command', 'Command Center'],
  ]) {
    await win.loadURL(`http://127.0.0.1:5180/#/${slug}`);
    await wait(3000);
    const info = await win.webContents.executeJavaScript(
      `({ heading: document.querySelector('h1')?.innerText, width: window.innerWidth, height: document.body.scrollHeight })`
    );
    fs.writeFileSync(path.join(OUT, `${slug}.png`), (await win.webContents.capturePage()).toPNG());
    console.log(`[FINAL] ${slug}`, JSON.stringify(info));
  }
  console.log('[ERRORS]', JSON.stringify(errors.slice(0, 10)));
  app.quit();
});
