import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  net,
  protocol,
  session,
  shell,
  type IpcMainInvokeEvent,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { JournalDatabase, loadSql } from './database';
import { JournalRepo, type DataPaths } from './repo';
import { analyzeCsv, buildImportPreview } from '../src/shared/csv';
import type {
  ImportFile,
  ImportKind,
  ImportMapping,
  ImportOptions,
  Settings,
  TradeInput,
  TradePatch,
} from '../src/shared/types';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'htt-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const devOrigin = process.env.VITE_DEV_SERVER_URL ? new URL(process.env.VITE_DEV_SERVER_URL).origin : '';
if (process.env.HTT_SMOKE_TEST && process.env.HTT_SMOKE_DIR) {
  app.setPath('userData', path.resolve(process.env.HTT_SMOKE_DIR));
}
let mainWindow: BrowserWindow | null = null;
let repo: JournalRepo | null = null;
let paths: DataPaths;
let wasmPath = '';

function resolveWasmPath(): string {
  if (app.isPackaged) return path.join(process.resourcesPath, 'sql-wasm.wasm');
  return path.join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
}

async function openJournal(): Promise<void> {
  const dataDir = app.getPath('userData');
  paths = {
    dataDir,
    dbFile: path.join(dataDir, 'journal.db'),
    attachmentsDir: path.join(dataDir, 'attachments'),
    backupsDir: path.join(dataDir, 'backups'),
  };
  fs.mkdirSync(paths.attachmentsDir, { recursive: true });
  fs.mkdirSync(paths.backupsDir, { recursive: true });
  wasmPath = resolveWasmPath();

  let db: JournalDatabase;
  try {
    db = await JournalDatabase.open(paths.dbFile, wasmPath);
    if (!db.integrityOk()) throw new Error('Database integrity check failed.');
  } catch (error) {
    console.error('Database open failed', error);
    if (fs.existsSync(paths.dbFile)) {
      const quarantined = `${paths.dbFile}.corrupt-${Date.now()}`;
      try {
        fs.renameSync(paths.dbFile, quarantined);
      } catch {
        /* ignore */
      }
      dialog.showErrorBox(
        'Journal database needs recovery',
        `HIGH TIMES TRADINGS could not open your journal database. The original file has been preserved at:\n\n${quarantined}\n\nA clean journal was created. Restore a backup from Control Panel → Data to recover your history.`
      );
    }
    db = await JournalDatabase.open(paths.dbFile, wasmPath);
  }
  repo = new JournalRepo(db, paths);
}

function trusted(event: IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  if (url.startsWith('file://')) return true;
  return Boolean(devOrigin) && url.startsWith(devOrigin);
}

type Handler = (...args: any[]) => unknown;

function handle(channel: string, fn: Handler): void {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!trusted(event)) throw new Error('Blocked untrusted IPC sender.');
    if (!repo) throw new Error('Journal database is not ready.');
    return fn(...args);
  });
}

function registerIpc(): void {
  handle('journal:bootstrap', () => ({
    settings: repo!.getSettings(),
    accounts: repo!.listAccounts(),
    instruments: repo!.listInstruments(),
    strategies: repo!.listStrategies(),
    reviews: repo!.listReviews(),
    mistakeCategories: repo!.listMistakeCategories(),
    tradeCount: repo!.listTrades().length,
    dbPath: paths.dbFile,
    appVersion: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    dataDir: paths.dataDir,
  }));

  handle('trades:list', () => repo!.listTrades());
  handle('trades:get', (id: string) => repo!.getTrade(id));
  handle('trades:save', (input: TradeInput | TradePatch) => repo!.saveTrade(input));
  handle('trades:delete', (id: string) => repo!.deleteTrade(id));
  handle('trades:duplicate', (id: string) => repo!.duplicateTrade(id));
  handle('trades:review', (ids: string[], reviewed: boolean) => repo!.setReviewed(ids, reviewed));

  handle('accounts:save', (input) => repo!.saveAccount(input));
  handle('accounts:delete', (id: string) => repo!.deleteAccount(id));
  handle('strategies:save', (input) => repo!.saveStrategy(input));
  handle('strategies:delete', (id: string) => repo!.deleteStrategy(id));
  handle('reviews:save', (input) => repo!.saveReview(input));
  handle('reviews:delete', (id: string) => repo!.deleteReview(id));

  handle('images:list', () => repo!.listImages());
  handle('images:add', (tradeId: string, files) => repo!.addImages(tradeId, files));
  handle('images:update', (id: string, patch) => repo!.updateImage(id, patch));
  handle('images:delete', (id: string) => repo!.deleteImage(id));

  handle('import:analyze', (files: ImportFile[]) => files.map((file) => analyzeCsv(file)));
  handle(
    'import:preview',
    (
      files: ImportFile[],
      analyses: { fileName: string; mapping: ImportMapping; kind: ImportKind }[],
      options: ImportOptions
    ) => {
      const existing = new Set(repo!.listTrades().map((trade) => trade.dedupeKey));
      return buildImportPreview(files, analyses, options, repo!.listInstruments(), existing);
    }
  );
  handle(
    'import:commit',
    (
      trades: TradeInput[],
      meta: {
        filename: string;
        kind: string;
        accountId: string;
        rowsRead: number;
        skipped: number;
        issues: any[];
      }
    ) => repo!.importCommit(trades, meta)
  );
  handle('import:list', () => repo!.listImports());
  handle('import:undo', (batchId: string) => repo!.undoImport(batchId));

  handle('files:readCsv', (filePaths: string[]) =>
    filePaths.map((file) => ({
      name: path.basename(file),
      text: fs.readFileSync(file, 'utf8'),
    }))
  );
  handle('files:open', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select CSV files',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'CSV files', extensions: ['csv', 'txt'] }],
    });
    return result.canceled ? [] : result.filePaths;
  });
  handle('files:openDirectory', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select a folder',
      properties: ['openDirectory'],
    });
    return result.canceled ? null : result.filePaths[0];
  });
  handle('files:reveal', (target: string) => {
    if (fs.existsSync(target)) shell.showItemInFolder(target);
  });
  handle('files:readImage', (target: string) => {
    const ext = path.extname(target).toLowerCase().replace('.', '') || 'png';
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    return `data:image/${mime};base64,${fs.readFileSync(target).toString('base64')}`;
  });

  handle('settings:update', (patch: Partial<Settings>) => repo!.saveSettings(patch));
  handle('instruments:save', (instrument) => repo!.saveInstrument(instrument));
  handle('instruments:delete', (symbol: string) => repo!.deleteInstrument(symbol));
  handle('mistakes:save', (name: string) => repo!.saveMistakeCategory(name));
  handle('db:info', () => repo!.dbInfo());

  handle('export:csv', async () => {
    const result = await dialog.showSaveDialog({
      title: 'Export trades',
      defaultPath: path.join(app.getPath('documents'), `HTT-trades-${new Date().toISOString().slice(0, 10)}.csv`),
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    return repo!.exportTradesCsv(result.filePath);
  });

  handle('backup:create', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Choose a folder for the backup',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths[0]) return { ok: false };
    return repo!.createBackup(result.filePaths[0]);
  });

  handle('backup:restore', async () => {
    const picked = await dialog.showOpenDialog({
      title: 'Select an HTT backup folder',
      properties: ['openDirectory'],
    });
    if (picked.canceled || !picked.filePaths[0]) return { ok: false };
    const dir = picked.filePaths[0];
    const source = path.join(dir, 'journal.db');
    if (!fs.existsSync(source)) {
      throw new Error('That folder does not contain journal.db. Select an HTT backup folder.');
    }
    const header = fs.readFileSync(source).subarray(0, 16).toString('binary');
    if (!header.startsWith('SQLite format 3')) {
      throw new Error('The backup database is not a valid SQLite file.');
    }
    const SQL = await loadSql(wasmPath);
    try {
      const probe = new SQL.Database(fs.readFileSync(source));
      const check = probe.exec('PRAGMA integrity_check');
      const value = check?.[0]?.values?.[0]?.[0];
      probe.close();
      if (value !== 'ok') throw new Error('integrity');
    } catch {
      throw new Error('The backup failed its integrity check and was not restored.');
    }

    const safety = repo!.createBackup(dir);
    if (!safety.ok || !safety.path) throw new Error('Could not create a safety backup; restore cancelled.');
    repo!.db.persist();
    repo!.db.close();
    try {
      fs.copyFileSync(source, paths.dbFile);
      fs.rmSync(paths.attachmentsDir, { recursive: true, force: true });
      fs.mkdirSync(paths.attachmentsDir, { recursive: true });
      const backupAttachments = path.join(dir, 'attachments');
      if (fs.existsSync(backupAttachments)) {
        fs.cpSync(backupAttachments, paths.attachmentsDir, { recursive: true });
      }
      const db = await JournalDatabase.open(paths.dbFile, wasmPath);
      repo = new JournalRepo(db, paths);
      return { ok: true, restored: repo.listTrades().length, safetyBackup: safety.path };
    } catch (error) {
      try {
        fs.copyFileSync(path.join(safety.path, 'journal.db'), paths.dbFile);
        const db = await JournalDatabase.open(paths.dbFile, wasmPath);
        repo = new JournalRepo(db, paths);
      } catch {
        /* manual recovery required */
      }
      throw new Error(`Restore failed and the previous journal was kept. ${(error as Error).message}`);
    }
  });

  handle('db:wipe', () => repo!.wipeJournal());
}

function send(action: string): void {
  mainWindow?.webContents.send('menu:action', action);
}

function buildMenu(): void {
  const isMac = process.platform === 'darwin';
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'HIGH TIMES TRADINGS',
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              { label: 'Settings', accelerator: 'Cmd+,', click: () => send('settings') },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Trade', accelerator: 'CmdOrCtrl+N', click: () => send('new-trade') },
        { label: 'Import CSV…', accelerator: 'CmdOrCtrl+Shift+I', click: () => send('import') },
        { type: 'separator' },
        { label: 'Export Trades CSV…', click: () => send('export') },
        { label: 'Back Up Journal…', click: () => send('backup') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'About HIGH TIMES TRADINGS', click: () => send('about') },
        { label: 'Open Data Folder', click: () => paths && shell.openPath(paths.dataDir) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function applyCsp(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const dev = isDev;
    const csp = [
      "default-src 'self'",
      `script-src 'self'${dev ? " 'unsafe-inline'" : ''}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: htt-media:",
      "font-src 'self' data:",
      `connect-src 'self'${dev && devOrigin ? ` ${devOrigin} ${devOrigin.replace(/^http/, 'ws')}` : ''}`,
      "media-src 'self' blob:",
      "object-src 'none'",
      "frame-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; ');
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

function createWindow(): void {
  const icon = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(app.getAppPath(), 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1180,
    minHeight: 720,
    show: false,
    backgroundColor: '#070B12',
    title: 'HIGH TIMES TRADINGS',
    icon: fs.existsSync(icon) ? icon : undefined,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.HTT_SMOKE_TEST) {
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        const result = await mainWindow?.webContents.executeJavaScript(`(async () => {
          const boot = await window.htt.bootstrap();
          const trades = await window.htt.listTrades();
          const saved = await window.htt.saveTrade({
            accountId: boot.accounts[0].id, symbol: 'MES', direction: 'long', quantity: 1,
            entryPrice: 6800, exitPrice: 6804, entryTime: new Date().toISOString(),
            exitTime: new Date(Date.now() + 600000).toISOString(), stopLoss: 6798, fees: 1.25
          });
          const detail = await window.htt.getTrade(saved.id);
          await window.htt.deleteTrade(saved.id);
          const firmAccount = await window.htt.saveAccount({
            name: 'Smoke Apex 50K', firm: 'Apex Trader Funding', externalAccountId: 'SMK-APEX-50K',
            type: 'evaluation', startingBalance: 50000, currency: 'USD'
          });
          const afterAccountSave = await window.htt.bootstrap();
          const accountRoundTrip = afterAccountSave.accounts.some((account) =>
            account.id === firmAccount.id && account.firm === 'Apex Trader Funding' &&
            account.externalAccountId === 'SMK-APEX-50K');
          await window.htt.deleteAccount(firmAccount.id);
          return { accounts: boot.accounts.length, instruments: boot.instruments.length, trades: trades.length,
            netPnl: saved.netPnl, points: saved.points, accountsAfter: detail.accountId === boot.accounts[0].id,
            accountRoundTrip };
        })()`);
        console.log('[SMOKE_OK]', JSON.stringify(result));
        setTimeout(() => app.quit(), 400);
      } catch (error) {
        console.error('[SMOKE_FAIL]', error);
        app.exit(1);
      }
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    await openJournal();

    protocol.handle('htt-media', (request) => {
      try {
        const url = new URL(request.url);
        const kind = url.hostname === 'thumb' ? 'thumb' : 'image';
        const id = decodeURIComponent(url.pathname.replace(/^\//, ''));
        const file = repo?.imagePath(id, kind);
        if (!file) return new Response('Not found', { status: 404 });
        return net.fetch(pathToFileURL(file).toString());
      } catch {
        return new Response('Bad request', { status: 400 });
      }
    });

    applyCsp();
    registerIpc();
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    try {
      repo?.db.persist();
      repo?.db.close();
    } catch {
      /* ignore shutdown persistence errors */
    }
  });
}
