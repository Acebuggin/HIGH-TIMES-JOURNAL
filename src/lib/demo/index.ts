import Papa from 'papaparse';
import type {
  Account,
  Bootstrap,
  DailyReview,
  ImportBatch,
  ImportFile,
  ImportIssue,
  ImportMapping,
  ImportOptions,
  Instrument,
  JournalApi,
  ReviewInput,
  Settings,
  Strategy,
  Trade,
  TradeImage,
  TradeInput,
  TradePatch,
} from '@/shared/types';
import { analyzeCsv, buildImportPreview } from '@/shared/csv';
import { computeTradeMetrics } from '@/shared/calc';
import { downloadBlob } from '@/lib/utils';
import { createDemoState, type DemoState } from './seed';

const STORAGE_KEY = 'htt.demo.journal.v2';

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      parsed.accounts = parsed.accounts.map((account) => ({
        ...account,
        externalAccountId: account.externalAccountId ?? '',
      }));
      return parsed;
    }
  } catch {
    /* fall through to a fresh seeded journal */
  }
  const state = createDemoState();
  saveState(state);
  return state;
}

function saveState(state: DemoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Demo storage is full; changes will last for this session only.', error);
  }
}

function withCounts(state: DemoState, trade: Trade): Trade {
  const list = state.images.filter((image) => image.tradeId === trade.id);
  return {
    ...trade,
    imageCount: list.length,
    thumbUrl: list.length > 0 ? list[list.length - 1].thumbUrl : null,
  };
}

export function createDemoApi(): JournalApi {
  let state = loadState();

  const persist = () => saveState(state);
  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? 'Unknown';

  const api: JournalApi & { resetDemo?: () => void } = {
    async bootstrap(): Promise<Bootstrap> {
      return {
        settings: state.settings,
        accounts: state.accounts,
        instruments: [...(await import('@/shared/instruments')).INSTRUMENTS],
        strategies: state.strategies,
        reviews: state.reviews,
        mistakeCategories: state.mistakeCategories,
        tradeCount: state.trades.length,
        dbPath: 'Browser preview · local demo store',
        appVersion: '1.0.1',
        platform: 'web preview',
        electron: 'demo',
        dataDir: 'localStorage',
      };
    },

    async listTrades(): Promise<Trade[]> {
      return [...state.trades]
        .sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime())
        .map((trade) => withCounts(state, trade));
    },

    async getTrade(id: string) {
      const trade = state.trades.find((t) => t.id === id);
      if (!trade) throw new Error('Trade not found.');
      return {
        ...withCounts(state, trade),
        images: state.images
          .filter((image) => image.tradeId === id)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      };
    },

    async saveTrade(input: TradeInput | TradePatch): Promise<Trade> {
      const instruments = (await import('@/shared/instruments')).INSTRUMENTS;
      const instrument = instruments.find(
        (i) => i.symbol === input.symbol.trim().toUpperCase()
      );
      if (!instrument) throw new Error(`Unknown instrument "${input.symbol}".`);
      if (!state.accounts.some((a) => a.id === input.accountId)) {
        throw new Error('Select a valid account.');
      }
      if (!(input.quantity > 0)) throw new Error('Quantity must be greater than zero.');
      const computed = computeTradeMetrics({ ...input, symbol: instrument.symbol }, instrument);
      const existing = 'id' in input ? state.trades.find((t) => t.id === input.id) : undefined;
      const now = new Date().toISOString();
      const trade: Trade = {
        id: existing?.id ?? `trade-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5)}`,
        accountId: input.accountId,
        symbol: instrument.symbol,
        direction: input.direction,
        quantity: input.quantity,
        entryPrice: input.entryPrice,
        exitPrice: input.exitPrice,
        entryTime: input.entryTime,
        exitTime: input.exitTime,
        stopLoss: input.stopLoss ?? null,
        takeProfit: input.takeProfit ?? null,
        fees: input.fees ?? 0,
        grossPnl: computed.grossPnl,
        netPnl: computed.netPnl,
        brokerPnl: input.brokerPnl ?? existing?.brokerPnl ?? null,
        pnlOverride: input.pnlOverride ?? null,
        points: computed.points,
        ticks: computed.ticks,
        riskAmount: computed.riskAmount,
        rMultiple: computed.rMultiple,
        strategyId: input.strategyId ?? null,
        session: input.session ?? null,
        setupQuality: input.setupQuality ?? null,
        grade: input.grade ?? null,
        emotion: input.emotion ?? null,
        mistakes: input.mistakes ?? [],
        lessons: input.lessons ?? '',
        tags: input.tags ?? [],
        notes: input.notes ?? '',
        reviewed: input.reviewed ?? false,
        dedupeKey: computed.dedupeKey,
        importBatchId: existing?.importBatchId ?? null,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      if (existing) {
        state.trades = state.trades.map((t) => (t.id === trade.id ? trade : t));
      } else {
        state.trades.unshift(trade);
      }
      persist();
      return withCounts(state, trade);
    },

    async deleteTrade(id: string) {
      const removedImages = state.images.filter((image) => image.tradeId === id);
      state.trades = state.trades.filter((t) => t.id !== id);
      state.images = state.images.filter((image) => image.tradeId !== id);
      void removedImages;
      persist();
    },

    async duplicateTrade(id: string) {
      const source = state.trades.find((t) => t.id === id);
      if (!source) throw new Error('Trade not found.');
      return api.saveTrade({
        accountId: source.accountId,
        symbol: source.symbol,
        direction: source.direction,
        quantity: source.quantity,
        entryPrice: source.entryPrice,
        exitPrice: source.exitPrice,
        entryTime: source.entryTime,
        exitTime: source.exitTime,
        stopLoss: source.stopLoss,
        takeProfit: source.takeProfit,
        fees: source.fees,
        pnlOverride: source.pnlOverride,
        strategyId: source.strategyId,
        session: source.session,
        setupQuality: source.setupQuality,
        grade: source.grade,
        emotion: source.emotion,
        mistakes: source.mistakes,
        lessons: source.lessons,
        tags: source.tags,
        notes: source.notes,
        reviewed: false,
      });
    },

    async setReviewed(ids: string[], reviewed: boolean) {
      const now = new Date().toISOString();
      state.trades = state.trades.map((trade) =>
        ids.includes(trade.id) ? { ...trade, reviewed, updatedAt: now } : trade
      );
      persist();
    },

    async saveAccount(input: Partial<Account> & { id?: string }): Promise<Account> {
      const existing = input.id ? state.accounts.find((a) => a.id === input.id) : undefined;
      if (existing) {
        Object.assign(existing, input);
        persist();
        return existing;
      }
      const account: Account = {
        id: `acc-${Date.now().toString(36)}`,
        name: input.name?.trim() || 'Untitled Account',
        firm: input.firm ?? '',
        externalAccountId: input.externalAccountId ?? '',
        type: (input.type as Account['type']) ?? 'personal',
        startingBalance: input.startingBalance ?? 0,
        profitTarget: input.profitTarget ?? null,
        maxLoss: input.maxLoss ?? null,
        dailyLossLimit: input.dailyLossLimit ?? null,
        consistencyPct: input.consistencyPct ?? null,
        status: (input.status as Account['status']) ?? 'active',
        currency: input.currency ?? 'USD',
        notes: input.notes ?? '',
        createdAt: new Date().toISOString(),
      };
      state.accounts.push(account);
      persist();
      return account;
    },

    async deleteAccount(id: string) {
      if (state.trades.some((t) => t.accountId === id)) {
        throw new Error('This account has trades. Move or delete its trades first.');
      }
      state.accounts = state.accounts.filter((a) => a.id !== id);
      persist();
    },

    async saveStrategy(input: Partial<Strategy> & { id?: string }): Promise<Strategy> {
      const existing = input.id ? state.strategies.find((s) => s.id === input.id) : undefined;
      if (existing) {
        Object.assign(existing, input);
        persist();
        return existing;
      }
      const strategy: Strategy = {
        id: `strat-${Date.now().toString(36)}`,
        name: input.name?.trim() || 'Untitled Strategy',
        description: input.description ?? '',
        entryRules: input.entryRules ?? '',
        exitRules: input.exitRules ?? '',
        riskManagement: input.riskManagement ?? '',
        confluences: input.confluences ?? '',
        sessions: input.sessions ?? [],
        instruments: input.instruments ?? [],
        checklist: input.checklist ?? [],
        notes: input.notes ?? '',
        createdAt: new Date().toISOString(),
      };
      state.strategies.push(strategy);
      persist();
      return strategy;
    },

    async deleteStrategy(id: string) {
      state.strategies = state.strategies.filter((s) => s.id !== id);
      state.trades = state.trades.map((t) => (t.strategyId === id ? { ...t, strategyId: null } : t));
      persist();
    },

    async saveReview(input: ReviewInput): Promise<DailyReview> {
      const existing = state.reviews.find(
        (r) =>
          (input.id && r.id === input.id) ||
          (r.date === input.date && r.scope === input.scope && (r.accountId ?? null) === (input.accountId ?? null))
      );
      const now = new Date().toISOString();
      if (existing) {
        Object.assign(existing, input, { updatedAt: now });
        persist();
        return existing;
      }
      const review: DailyReview = {
        id: `review-${Date.now().toString(36)}`,
        date: input.date,
        scope: input.scope,
        accountId: input.accountId ?? null,
        wentWell: input.wentWell ?? '',
        wentWrong: input.wentWrong ?? '',
        planAdherence: input.planAdherence ?? null,
        emotionalState: input.emotionalState ?? '',
        bestSetup: input.bestSetup ?? '',
        biggestMistake: input.biggestMistake ?? '',
        lessons: input.lessons ?? '',
        nextSession: input.nextSession ?? '',
        notes: input.notes ?? '',
        createdAt: now,
        updatedAt: now,
      };
      state.reviews.unshift(review);
      persist();
      return review;
    },

    async deleteReview(id: string) {
      state.reviews = state.reviews.filter((r) => r.id !== id);
      persist();
    },

    async listImages(): Promise<TradeImage[]> {
      return state.images
        .map((image) => {
          const trade = state.trades.find((t) => t.id === image.tradeId);
          return {
            ...image,
            symbol: trade?.symbol,
            exitTime: trade?.exitTime,
            netPnl: trade ? (trade.pnlOverride ?? trade.netPnl) : undefined,
            direction: trade?.direction,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async addImages(tradeId: string, files: { path?: string; name: string; dataUrl?: string }[]) {
      const trade = state.trades.find((t) => t.id === tradeId);
      if (!trade) throw new Error('Trade not found.');
      let order = state.images.filter((image) => image.tradeId === tradeId).length;
      const created: TradeImage[] = [];
      for (const file of files) {
        if (!file.dataUrl) continue;
        if (!/^data:image\//.test(file.dataUrl)) continue;
        const image: TradeImage = {
          id: `img-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5)}`,
          tradeId,
          url: file.dataUrl,
          thumbUrl: file.dataUrl,
          caption: file.name || '',
          category: 'other',
          sortOrder: order++,
          width: null,
          height: null,
          createdAt: new Date().toISOString(),
          symbol: trade.symbol,
          exitTime: trade.exitTime,
          netPnl: trade.pnlOverride ?? trade.netPnl,
          direction: trade.direction,
        };
        state.images.push(image);
        created.push(image);
      }
      persist();
      return created;
    },

    async updateImage(id, patch) {
      const image = state.images.find((entry) => entry.id === id);
      if (!image) throw new Error('Screenshot not found.');
      Object.assign(image, patch);
      persist();
      return image;
    },

    async deleteImage(id) {
      state.images = state.images.filter((image) => image.id !== id);
      persist();
    },

    async importAnalyze(files: ImportFile[]) {
      return files.map((file) => analyzeCsv(file));
    },

    async importPreview(
      files: ImportFile[],
      analyses: { fileName: string; mapping: ImportMapping; kind: 'executions' | 'trades' | 'unknown' }[],
      options: ImportOptions
    ) {
      const instruments = (await import('@/shared/instruments')).INSTRUMENTS;
      return buildImportPreview(
        files,
        analyses,
        options,
        instruments,
        new Set(state.trades.map((trade) => trade.dedupeKey))
      );
    },

    async importCommit(trades: TradeInput[], meta) {
      const instruments = (await import('@/shared/instruments')).INSTRUMENTS;
      const batchId = `batch-${Date.now().toString(36)}`;
      const existing = new Set(state.trades.map((trade) => trade.dedupeKey));
      let duplicates = 0;
      let imported = 0;
      let fees = 0;
      let net = 0;
      const issues: ImportIssue[] = [...meta.issues];
      const now = new Date().toISOString();
      for (const input of trades) {
        const instrument = instruments.find((i) => i.symbol === input.symbol.toUpperCase());
        if (!instrument) continue;
        const computed = computeTradeMetrics(input, instrument);
        if (existing.has(computed.dedupeKey)) {
          duplicates++;
          continue;
        }
        existing.add(computed.dedupeKey);
        const trade: Trade = {
          id: `trade-${Date.now().toString(36)}-${imported}`,
          accountId: input.accountId,
          symbol: instrument.symbol,
          direction: input.direction,
          quantity: input.quantity,
          entryPrice: input.entryPrice,
          exitPrice: input.exitPrice,
          entryTime: input.entryTime,
          exitTime: input.exitTime,
          stopLoss: input.stopLoss ?? null,
          takeProfit: input.takeProfit ?? null,
          fees: input.fees ?? 0,
          grossPnl: computed.grossPnl,
          netPnl: computed.netPnl,
          brokerPnl: input.brokerPnl ?? null,
          pnlOverride: null,
          points: computed.points,
          ticks: computed.ticks,
          riskAmount: computed.riskAmount,
          rMultiple: computed.rMultiple,
          strategyId: input.strategyId ?? null,
          session: input.session ?? null,
          setupQuality: null,
          grade: null,
          emotion: null,
          mistakes: [],
          lessons: '',
          tags: input.tags ?? [],
          notes: input.notes ?? '',
          reviewed: false,
          dedupeKey: computed.dedupeKey,
          importBatchId: batchId,
          createdAt: now,
          updatedAt: now,
        };
        state.trades.unshift(trade);
        imported++;
        fees += trade.fees;
        net += trade.netPnl;
      }
      if (imported === 0) {
        throw new Error(
          duplicates > 0
            ? 'Every row is already in the journal. Nothing was imported.'
            : 'No valid trades were found to import.'
        );
      }
      state.imports.unshift({
        id: batchId,
        filename: meta.filename,
        format: meta.kind,
        accountId: meta.accountId,
        importedAt: now,
        rowCount: meta.rowsRead,
        tradeCount: imported,
        skippedCount: meta.skipped + duplicates,
        status: 'imported',
        kind: meta.kind,
      });
      persist();
      return {
        batchId,
        imported,
        duplicates,
        skipped: meta.skipped,
        issues,
        totals: { netPnl: Math.round(net * 100) / 100, fees: Math.round(fees * 100) / 100 },
      };
    },

    async listImports(): Promise<ImportBatch[]> {
      return [...state.imports].sort((a, b) => b.importedAt.localeCompare(a.importedAt));
    },

    async undoImport(batchId: string) {
      const batch = state.imports.find((entry) => entry.id === batchId);
      if (!batch) throw new Error('Import batch not found.');
      if (batch.status === 'undone') throw new Error('This import has already been undone.');
      const ids = state.trades.filter((trade) => trade.importBatchId === batchId).map((trade) => trade.id);
      state.trades = state.trades.filter((trade) => trade.importBatchId !== batchId);
      state.images = state.images.filter((image) => !ids.includes(image.tradeId));
      batch.status = 'undone';
      persist();
    },

    async readCsvFiles(): Promise<ImportFile[]> {
      return [];
    },
    async openFiles(): Promise<string[]> {
      return [];
    },
    async openDirectory(): Promise<string | null> {
      return null;
    },
    async revealPath() {
      /* not available in browser preview */
    },
    async readImageAsDataUrl(path: string) {
      return path;
    },

    async updateSettings(patch: Partial<Settings>): Promise<Settings> {
      state.settings = { ...state.settings, ...patch };
      persist();
      return state.settings;
    },

    async saveInstrument(instrument: Instrument): Promise<Instrument> {
      const { saveCustomInstrument } = await import('./instruments');
      saveCustomInstrument(instrument);
      return instrument;
    },
    async deleteInstrument() {
      throw new Error('Instrument editing is available in the desktop app.');
    },

    async saveMistakeCategory(name: string) {
      if (!state.mistakeCategories.includes(name.trim())) {
        state.mistakeCategories.push(name.trim());
        persist();
      }
      return state.mistakeCategories;
    },

    async exportTradesCsv() {
      const rows = state.trades.map((trade) => ({
        Date: trade.exitTime,
        Account: accountName(trade.accountId),
        Instrument: trade.symbol,
        Direction: trade.direction,
        Contracts: trade.quantity,
        'Entry Time': trade.entryTime,
        'Entry Price': trade.entryPrice,
        'Exit Time': trade.exitTime,
        'Exit Price': trade.exitPrice,
        'Gross P&L': trade.grossPnl,
        Fees: trade.fees,
        'Net P&L': trade.pnlOverride ?? trade.netPnl,
        Strategy: state.strategies.find((s) => s.id === trade.strategyId)?.name ?? '',
        Grade: trade.grade ?? '',
        Mistakes: trade.mistakes.join('; '),
        Notes: trade.notes,
      }));
      downloadBlob(Papa.unparse(rows), 'HTT-trades.csv', 'text/csv');
      return { ok: true, path: 'Downloads' };
    },

    async createBackup() {
      downloadBlob(JSON.stringify(state, null, 2), `HTT-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      return { ok: true, path: 'Downloads' };
    },

    async restoreBackup() {
      return {
        ok: false,
        error: 'Backup restore runs in the installed desktop app, where the SQLite database and attachments live.',
      };
    },

    async dbInfo() {
      return {
        path: 'Browser preview · localStorage',
        sizeBytes: new Blob([JSON.stringify(state)]).size,
        tradeCount: state.trades.length,
        imageCount: state.images.length,
        accountCount: state.accounts.length,
        dataDir: 'Browser preview',
        backupDir: 'Downloads',
      };
    },

    async wipeData() {
      state.trades = [];
      state.images = [];
      state.reviews = [];
      state.imports = [];
      persist();
    },

    async uninstallApp() {
      return {
        ok: false,
        error: 'Uninstall is available in the installed desktop app, not the browser preview.',
      };
    },

    onMenuAction() {
      return () => undefined;
    },
  };

  return api;
}
