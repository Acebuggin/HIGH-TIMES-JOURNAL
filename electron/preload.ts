import { contextBridge, ipcRenderer, webUtils } from 'electron';

const invoke = (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args);

const api = {
  bootstrap: () => invoke('journal:bootstrap'),
  listTrades: () => invoke('trades:list'),
  getTrade: (id: string) => invoke('trades:get', id),
  saveTrade: (input: unknown) => invoke('trades:save', input),
  deleteTrade: (id: string) => invoke('trades:delete', id),
  duplicateTrade: (id: string) => invoke('trades:duplicate', id),
  setReviewed: (ids: string[], reviewed: boolean) => invoke('trades:review', ids, reviewed),
  saveAccount: (input: unknown) => invoke('accounts:save', input),
  deleteAccount: (id: string) => invoke('accounts:delete', id),
  saveStrategy: (input: unknown) => invoke('strategies:save', input),
  deleteStrategy: (id: string) => invoke('strategies:delete', id),
  saveReview: (input: unknown) => invoke('reviews:save', input),
  deleteReview: (id: string) => invoke('reviews:delete', id),
  listImages: () => invoke('images:list'),
  addImages: (tradeId: string, files: unknown[]) => invoke('images:add', tradeId, files),
  updateImage: (id: string, patch: unknown) => invoke('images:update', id, patch),
  deleteImage: (id: string) => invoke('images:delete', id),
  importAnalyze: (files: unknown[]) => invoke('import:analyze', files),
  importPreview: (files: unknown[], analyses: unknown[], options: unknown) =>
    invoke('import:preview', files, analyses, options),
  importCommit: (trades: unknown[], meta: unknown) => invoke('import:commit', trades, meta),
  listImports: () => invoke('import:list'),
  undoImport: (batchId: string) => invoke('import:undo', batchId),
  readCsvFiles: (paths: string[]) => invoke('files:readCsv', paths),
  openFiles: () => invoke('files:open'),
  openDirectory: () => invoke('files:openDirectory'),
  revealPath: (path: string) => invoke('files:reveal', path),
  readImageAsDataUrl: (path: string) => invoke('files:readImage', path),
  updateSettings: (patch: unknown) => invoke('settings:update', patch),
  saveInstrument: (instrument: unknown) => invoke('instruments:save', instrument),
  deleteInstrument: (symbol: string) => invoke('instruments:delete', symbol),
  saveMistakeCategory: (name: string) => invoke('mistakes:save', name),
  exportTradesCsv: () => invoke('export:csv'),
  createBackup: () => invoke('backup:create'),
  restoreBackup: () => invoke('backup:restore'),
  dbInfo: () => invoke('db:info'),
  wipeData: () => invoke('db:wipe'),
  uninstallApp: () => invoke('app:uninstall'),
  onMenuAction: (cb: (action: string) => void) => {
    const listener = (_event: unknown, action: string) => cb(action);
    ipcRenderer.on('menu:action', listener);
    return () => ipcRenderer.removeListener('menu:action', listener);
  },
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
};

contextBridge.exposeInMainWorld('htt', api);
