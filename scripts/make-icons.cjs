/* Renders the HTT monogram to the installer icons. Development-only. */
const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const build = path.join(root, 'build');
fs.mkdirSync(build, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(root, 'public', 'favicon.svg'), 'utf8');

  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    useContentSize: true,
    show: false,
    frame: false,
    webPreferences: { contextIsolation: true },
  });

  await win.loadURL('data:text/html,<html><body style="margin:0"><canvas id="c" width="1024" height="1024"></canvas></body></html>');
  const dataUrl = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
    const svg = ${JSON.stringify(svg)};
    const image = new Image();
    image.onload = () => {
      const canvas = document.getElementById('c');
      const context = canvas.getContext('2d');
      context.clearRect(0, 0, 1024, 1024);
      context.drawImage(image, 0, 0, 1024, 1024);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => reject(new Error('SVG failed to load'));
    image.src = 'data:image/svg+xml;base64,' + btoa(svg);
  })`);

  const png = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
  fs.writeFileSync(path.join(build, 'icon.png'), png);

  const source = nativeImage.createFromBuffer(png);
  const icon256 = source.resize({ width: 256, height: 256, quality: 'best' }).toPNG();
  fs.writeFileSync(path.join(build, 'icon-256.png'), icon256);

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = 0;
  entry[1] = 0;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(icon256.length, 8);
  entry.writeUInt32LE(22, 12);
  fs.writeFileSync(path.join(build, 'icon.ico'), Buffer.concat([header, entry, icon256]));

  console.log('[ICONS]', JSON.stringify({ png: source.getSize(), bytes: png.length, icoBytes: 22 + icon256.length }));
  app.quit();
});
