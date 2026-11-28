import fs from 'node:fs';
import path from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { nativeImage } from 'electron';
import Papa from 'papaparse';
import {
  accountsTable,
  importBatchesTable,
  instrumentsTable,
  mistakeCategoriesTable,
  reviewsTable,
  settingsTable,
  strategiesTable,
  tradeImagesTable,
  tradesTable,
  type AccountRow,
  type ImageRow,
  type ImportBatchRow,
  type ReviewRow,
  type StrategyRow,
  type TradeRow,
} from './schema';
import type { JournalDatabase } from './database';
import type {
  Account,
  DailyReview,
  DatabaseInfo,
  ImportBatch,
  ImportIssue,
  ImportResult,
  Instrument,
  ReviewInput,
  Settings,
  Strategy,
  Trade,
  TradeDetail,
  TradeImage,
  TradeInput,
  TradePatch,
} from '../src/shared/types';
import { DEFAULT_SETTINGS } from '../src/shared/instruments';
import { computeTradeMetrics } from '../src/shared/calc';
import { roundMoney, safeJson, uid } from '../src/shared/utils';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

export interface DataPaths {
  dataDir: string;
  dbFile: string;
  attachmentsDir: string;
  backupsDir: string;
}

export class JournalRepo {
  db: JournalDatabase;
  paths: DataPaths;

  constructor(db: JournalDatabase, paths: DataPaths) {
    this.db = db;
    this.paths = paths;
  }

  /* ------------------------------- settings ------------------------------ */

  getSettings(): Settings {
    const rows = this.db.orm.select().from(settingsTable).all();
    const stored: Record<string, unknown> = {};
    for (const row of rows) {
      stored[row.key] = safeJson(row.value, row.value);
    }
    return { ...DEFAULT_SETTINGS, ...stored } as Settings;
  }

  saveSettings(patch: Partial<Settings>): Settings {
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      this.db.orm
        .insert(settingsTable)
        .values({ key, value: JSON.stringify(value) })
        .onConflictDoUpdate({ target: settingsTable.key, set: { value: JSON.stringify(value) } })
        .run();
    }
    this.db.persist();
    return this.getSettings();
  }

  /* ------------------------------- accounts ------------------------------ */

  private mapAccount(row: AccountRow): Account {
    return {
      id: row.id,
      name: row.name,
      firm: row.firm,
      externalAccountId: row.externalAccountId ?? '',
      type: row.type as Account['type'],
      startingBalance: row.startingBalance,
      profitTarget: row.profitTarget,
      maxLoss: row.maxLoss,
      dailyLossLimit: row.dailyLossLimit,
      consistencyPct: row.consistencyPct,
      status: row.status as Account['status'],
      currency: row.currency,
      notes: row.notes,
      createdAt: row.createdAt,
    };
  }

  listAccounts(): Account[] {
    return this.db.orm
      .select()
      .from(accountsTable)
      .all()
      .map((row) => this.mapAccount(row));
  }

  saveAccount(input: Partial<Account> & { id?: string }): Account {
    const id = input.id || uid();
    const existing = input.id
      ? this.db.orm.select().from(accountsTable).where(eq(accountsTable.id, input.id)).get()
      : undefined;
    const row: AccountRow = {
      id,
      name: (input.name ?? existing?.name ?? 'Untitled Account').trim() || 'Untitled Account',
      firm: input.firm ?? existing?.firm ?? '',
      externalAccountId: input.externalAccountId ?? existing?.externalAccountId ?? '',
      type: input.type ?? existing?.type ?? 'personal',
      startingBalance: Number(input.startingBalance ?? existing?.startingBalance ?? 0) || 0,
      profitTarget: input.profitTarget ?? existing?.profitTarget ?? null,
      maxLoss: input.maxLoss ?? existing?.maxLoss ?? null,
      dailyLossLimit: input.dailyLossLimit ?? existing?.dailyLossLimit ?? null,
      consistencyPct: input.consistencyPct ?? existing?.consistencyPct ?? null,
      status: input.status ?? existing?.status ?? 'active',
      currency: input.currency ?? existing?.currency ?? 'USD',
      notes: input.notes ?? existing?.notes ?? '',
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    this.db.orm
      .insert(accountsTable)
      .values(row)
      .onConflictDoUpdate({ target: accountsTable.id, set: row })
      .run();
    this.db.persist();
    return this.mapAccount(row);
  }

  deleteAccount(id: string): void {
    const count = this.db.orm
      .select({ id: tradesTable.id })
      .from(tradesTable)
      .where(eq(tradesTable.accountId, id))
      .all().length;
    if (count > 0) {
      throw new Error('This account has trades. Move or delete its trades before removing the account.');
    }
    this.db.orm.delete(reviewsTable).where(eq(reviewsTable.accountId, id)).run();
    this.db.orm.delete(accountsTable).where(eq(accountsTable.id, id)).run();
    this.db.persist();
  }

  /* ------------------------------ instruments ----------------------------- */

  listInstruments(): Instrument[] {
    return this.db.orm
      .select()
      .from(instrumentsTable)
      .all()
      .map((row) => ({
        symbol: row.symbol.toUpperCase(),
        name: row.name,
        tickSize: row.tickSize,
        tickValue: row.tickValue,
        pointValue: row.pointValue,
        defaultFees: row.defaultFees,
        sector: row.sector,
        isCustom: row.isCustom === 1,
      }))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));
  }

  saveInstrument(input: Instrument): Instrument {
    const symbol = input.symbol.trim().toUpperCase();
    if (!symbol) throw new Error('Instrument symbol is required.');
    if (!(input.tickSize > 0)) throw new Error('Tick size must be greater than zero.');
    if (!(input.pointValue > 0)) throw new Error('Point value must be greater than zero.');
    const row = {
      symbol,
      name: input.name.trim() || symbol,
      tickSize: input.tickSize,
      tickValue: input.tickValue > 0 ? input.tickValue : input.tickSize * input.pointValue,
      pointValue: input.pointValue,
      defaultFees: input.defaultFees || 0,
      sector: input.sector || 'Custom',
      isCustom: input.isCustom ? 1 : 0,
    };
    this.db.orm
      .insert(instrumentsTable)
      .values(row)
      .onConflictDoUpdate({ target: instrumentsTable.symbol, set: row })
      .run();
    this.db.persist();
    return { ...row, isCustom: row.isCustom === 1 };
  }

  deleteInstrument(symbol: string): void {
    const used = this.db.orm
      .select({ id: tradesTable.id })
      .from(tradesTable)
      .where(eq(tradesTable.symbol, symbol))
      .all().length;
    if (used > 0) throw new Error('This instrument is used by existing trades and cannot be removed.');
    this.db.orm.delete(instrumentsTable).where(eq(instrumentsTable.symbol, symbol)).run();
    this.db.persist();
  }

  /* ------------------------------- strategies ----------------------------- */

  private mapStrategy(row: StrategyRow): Strategy {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      entryRules: row.entryRules,
      exitRules: row.exitRules,
      riskManagement: row.riskManagement,
      confluences: row.confluences,
      sessions: safeJson<string[]>(row.sessions, []),
      instruments: safeJson<string[]>(row.instruments, []),
      checklist: safeJson<string[]>(row.checklist, []),
      notes: row.notes,
      createdAt: row.createdAt,
    };
  }

  listStrategies(): Strategy[] {
    return this.db.orm
      .select()
      .from(strategiesTable)
      .all()
      .map((row) => this.mapStrategy(row))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  saveStrategy(input: Partial<Strategy> & { id?: string }): Strategy {
    const id = input.id || uid();
    const existing = input.id
      ? this.db.orm.select().from(strategiesTable).where(eq(strategiesTable.id, input.id)).get()
      : undefined;
    const row: StrategyRow = {
      id,
      name: (input.name ?? existing?.name ?? 'Untitled Strategy').trim() || 'Untitled Strategy',
      description: input.description ?? existing?.description ?? '',
      entryRules: input.entryRules ?? existing?.entryRules ?? '',
      exitRules: input.exitRules ?? existing?.exitRules ?? '',
      riskManagement: input.riskManagement ?? existing?.riskManagement ?? '',
      confluences: input.confluences ?? existing?.confluences ?? '',
      sessions: JSON.stringify(input.sessions ?? safeJson(existing?.sessions ?? '[]', [])),
      instruments: JSON.stringify(input.instruments ?? safeJson(existing?.instruments ?? '[]', [])),
      checklist: JSON.stringify(input.checklist ?? safeJson(existing?.checklist ?? '[]', [])),
      notes: input.notes ?? existing?.notes ?? '',
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    this.db.orm
      .insert(strategiesTable)
      .values(row)
      .onConflictDoUpdate({ target: strategiesTable.id, set: row })
      .run();
    this.db.persist();
    return this.mapStrategy(row);
  }

  deleteStrategy(id: string): void {
    this.db.orm.update(tradesTable).set({ strategyId: null }).where(eq(tradesTable.strategyId, id)).run();
    this.db.orm.delete(strategiesTable).where(eq(strategiesTable.id, id)).run();
    this.db.persist();
  }

  /* -------------------------------- reviews ------------------------------- */

  private mapReview(row: ReviewRow): DailyReview {
    return {
      id: row.id,
      date: row.date,
      scope: row.scope as DailyReview['scope'],
      accountId: row.accountId,
      wentWell: row.wentWell,
      wentWrong: row.wentWrong,
      planAdherence: row.planAdherence,
      emotionalState: row.emotionalState,
      bestSetup: row.bestSetup,
      biggestMistake: row.biggestMistake,
      lessons: row.lessons,
      nextSession: row.nextSession,
      notes: row.notes,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  listReviews(): DailyReview[] {
    return this.db.orm
      .select()
      .from(reviewsTable)
      .all()
      .map((row) => this.mapReview(row))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  saveReview(input: ReviewInput): DailyReview {
    const existing = input.id
      ? this.db.orm.select().from(reviewsTable).where(eq(reviewsTable.id, input.id)).get()
      : this.db.orm
          .select()
          .from(reviewsTable)
          .all()
          .find(
            (row) =>
              row.date === input.date &&
              row.scope === input.scope &&
              (row.accountId ?? null) === (input.accountId ?? null)
          );
    const id = existing?.id ?? input.id ?? uid();
    const now = new Date().toISOString();
    const row: ReviewRow = {
      id,
      date: input.date,
      scope: input.scope,
      accountId: input.accountId,
      wentWell: input.wentWell ?? existing?.wentWell ?? '',
      wentWrong: input.wentWrong ?? existing?.wentWrong ?? '',
      planAdherence: input.planAdherence ?? existing?.planAdherence ?? null,
      emotionalState: input.emotionalState ?? existing?.emotionalState ?? '',
      bestSetup: input.bestSetup ?? existing?.bestSetup ?? '',
      biggestMistake: input.biggestMistake ?? existing?.biggestMistake ?? '',
      lessons: input.lessons ?? existing?.lessons ?? '',
      nextSession: input.nextSession ?? existing?.nextSession ?? '',
      notes: input.notes ?? existing?.notes ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.db.orm
      .insert(reviewsTable)
      .values(row)
      .onConflictDoUpdate({ target: reviewsTable.id, set: row })
      .run();
    this.db.persist();
    return this.mapReview(row);
  }

  deleteReview(id: string): void {
    this.db.orm.delete(reviewsTable).where(eq(reviewsTable.id, id)).run();
    this.db.persist();
  }

  /* --------------------------------- trades ------------------------------- */

  private mapTrade(row: TradeRow): Trade {
    return {
      id: row.id,
      accountId: row.accountId,
      symbol: row.symbol,
      direction: row.direction as Trade['direction'],
      quantity: row.quantity,
      entryPrice: row.entryPrice,
      exitPrice: row.exitPrice,
      entryTime: row.entryTime,
      exitTime: row.exitTime,
      stopLoss: row.stopLoss,
      takeProfit: row.takeProfit,
      fees: row.fees,
      grossPnl: row.grossPnl,
      netPnl: row.netPnl,
      brokerPnl: row.brokerPnl,
      pnlOverride: row.pnlOverride,
      points: row.points,
      ticks: row.ticks,
      riskAmount: row.riskAmount,
      rMultiple: row.rMultiple,
      strategyId: row.strategyId,
      session: row.session,
      setupQuality: row.setupQuality,
      grade: row.grade,
      emotion: row.emotion,
      mistakes: safeJson<string[]>(row.mistakes, []),
      lessons: row.lessons,
      tags: safeJson<string[]>(row.tags, []),
      notes: row.notes,
      reviewed: row.reviewed === 1,
      dedupeKey: row.dedupeKey,
      importBatchId: row.importBatchId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  listTrades(): Trade[] {
    const rows = this.db.orm.select().from(tradesTable).all();
    const images = this.db.orm
      .select({ tradeId: tradeImagesTable.tradeId, id: tradeImagesTable.id })
      .from(tradeImagesTable)
      .all();
    const counts = new Map<string, { count: number; first: string }>();
    for (const image of images) {
      const entry = counts.get(image.tradeId);
      if (entry) entry.count++;
      else counts.set(image.tradeId, { count: 1, first: image.id });
    }
    return rows
      .map((row) => {
        const info = counts.get(row.id);
        return {
          ...this.mapTrade(row),
          imageCount: info?.count ?? 0,
          thumbUrl: info ? this.imageUrl(info.first, 'thumb') : null,
        };
      })
      .sort((a, b) => new Date(b.exitTime).getTime() - new Date(a.exitTime).getTime());
  }

  getTrade(id: string): TradeDetail {
    const row = this.db.orm.select().from(tradesTable).where(eq(tradesTable.id, id)).get();
    if (!row) throw new Error('Trade not found.');
    return {
      ...this.mapTrade(row),
      images: this.imagesForTrade(id),
    };
  }

  saveTrade(input: TradeInput | TradePatch): Trade {
    const instrument = this.listInstruments().find(
      (i) => i.symbol === input.symbol.toUpperCase().trim()
    );
    if (!instrument) {
      throw new Error(`Unknown instrument "${input.symbol}". Add it in Settings → Instruments.`);
    }
    if (!this.listAccounts().some((a) => a.id === input.accountId)) {
      throw new Error('Select a valid account before saving this trade.');
    }
    if (!(input.quantity > 0)) throw new Error('Quantity must be greater than zero.');
    if (!Number.isFinite(input.entryPrice) || !Number.isFinite(input.exitPrice)) {
      throw new Error('Entry and exit prices must be valid numbers.');
    }
    if (!Number.isFinite(new Date(input.entryTime).getTime()) || !Number.isFinite(new Date(input.exitTime).getTime())) {
      throw new Error('Entry and exit times are required.');
    }

    const computed = computeTradeMetrics({ ...input, symbol: instrument.symbol }, instrument);
    const existingId = 'id' in input ? input.id : undefined;
    const existing = existingId
      ? this.db.orm.select().from(tradesTable).where(eq(tradesTable.id, existingId)).get()
      : undefined;
    const now = new Date().toISOString();
    const row: TradeRow = {
      id: existing?.id ?? uid(),
      accountId: input.accountId,
      symbol: instrument.symbol,
      direction: input.direction,
      quantity: input.quantity,
      entryPrice: input.entryPrice,
      exitPrice: input.exitPrice,
      entryTime: new Date(input.entryTime).toISOString(),
      exitTime: new Date(input.exitTime).toISOString(),
      stopLoss: input.stopLoss ?? null,
      takeProfit: input.takeProfit ?? null,
      fees: roundMoney(input.fees ?? 0),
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
      mistakes: JSON.stringify(input.mistakes ?? []),
      lessons: input.lessons ?? '',
      tags: JSON.stringify(input.tags ?? []),
      notes: input.notes ?? '',
      reviewed: input.reviewed ? 1 : 0,
      dedupeKey: computed.dedupeKey,
      importBatchId: existing?.importBatchId ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.db.orm
      .insert(tradesTable)
      .values(row)
      .onConflictDoUpdate({ target: tradesTable.id, set: row })
      .run();
    this.db.persist();
    return this.mapTrade(row);
  }

  deleteTrade(id: string): void {
    const images = this.imagesForTrade(id);
    for (const image of images) this.removeImageFiles(image);
    this.db.orm.delete(tradeImagesTable).where(eq(tradeImagesTable.tradeId, id)).run();
    this.db.orm.delete(tradesTable).where(eq(tradesTable.id, id)).run();
    this.db.persist();
  }

  duplicateTrade(id: string): Trade {
    const source = this.getTrade(id);
    const now = new Date().toISOString();
    return this.saveTrade({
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
      brokerPnl: source.brokerPnl,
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
  }

  setReviewed(ids: string[], reviewed: boolean): void {
    if (ids.length === 0) return;
    this.db.orm
      .update(tradesTable)
      .set({ reviewed: reviewed ? 1 : 0, updatedAt: new Date().toISOString() })
      .where(inArray(tradesTable.id, ids))
      .run();
    this.db.persist();
  }

  /* --------------------------------- images ------------------------------- */

  imageUrl(id: string, kind: 'image' | 'thumb'): string {
    return `htt-media://${kind}/${id}`;
  }

  private mapImage(row: ImageRow): TradeImage {
    return {
      id: row.id,
      tradeId: row.tradeId,
      url: this.imageUrl(row.id, 'image'),
      thumbUrl: this.imageUrl(row.id, 'thumb'),
      caption: row.caption,
      category: row.category as TradeImage['category'],
      sortOrder: row.sortOrder,
      width: row.width,
      height: row.height,
      createdAt: row.createdAt,
    };
  }

  imagePath(id: string, kind: 'image' | 'thumb'): string | null {
    const row = this.db.orm.select().from(tradeImagesTable).where(eq(tradeImagesTable.id, id)).get();
    if (!row) return null;
    const filename = kind === 'thumb' ? row.thumbFilename : row.filename;
    const full = path.join(this.paths.attachmentsDir, filename);
    if (!fs.existsSync(full)) return null;
    return full;
  }

  imagesForTrade(tradeId: string): TradeImage[] {
    return this.db.orm
      .select()
      .from(tradeImagesTable)
      .where(eq(tradeImagesTable.tradeId, tradeId))
      .all()
      .map((row) => this.mapImage(row))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  listImages(): TradeImage[] {
    const trades = new Map(this.listTrades().map((t) => [t.id, t]));
    return this.db.orm
      .select()
      .from(tradeImagesTable)
      .all()
      .map((row) => {
        const trade = trades.get(row.tradeId);
        return {
          ...this.mapImage(row),
          symbol: trade?.symbol,
          exitTime: trade?.exitTime,
          netPnl: trade ? (trade.pnlOverride ?? trade.netPnl) : undefined,
          direction: trade?.direction,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  addImages(
    tradeId: string,
    files: { path?: string; name: string; dataUrl?: string }[]
  ): TradeImage[] {
    this.getTrade(tradeId);
    fs.mkdirSync(this.paths.attachmentsDir, { recursive: true });
    const existing = this.imagesForTrade(tradeId);
    let sortOrder = existing.length;
    const created: TradeImage[] = [];

    for (const file of files) {
      try {
        let buffer: Buffer;
        let originalName = file.name || 'screenshot.png';
        if (file.path) {
          const stats = fs.statSync(file.path);
          if (stats.size > MAX_IMAGE_BYTES) throw new Error('Image is larger than 30 MB.');
          buffer = fs.readFileSync(file.path);
          originalName = path.basename(file.path);
        } else if (file.dataUrl) {
          const match = /^data:image\/([a-zA-Z0-9.+-]+);base64,(.*)$/s.exec(file.dataUrl);
          if (!match) throw new Error('Unsupported clipboard image data.');
          buffer = Buffer.from(match[2], 'base64');
          if (buffer.length > MAX_IMAGE_BYTES) throw new Error('Image is larger than 30 MB.');
          const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
          originalName = `clipboard.${ext}`;
        } else {
          continue;
        }

        const originalExt = path.extname(originalName).toLowerCase();
        const ext = IMAGE_EXTENSIONS.has(originalExt) ? originalExt : '.png';
        const id = uid();
        const filename = `${id}${ext}`;
        const thumbFilename = `${id}-thumb.jpg`;
        const fullPath = path.join(this.paths.attachmentsDir, filename);
        fs.writeFileSync(fullPath, buffer);

        let width: number | null = null;
        let height: number | null = null;
        try {
          const image = nativeImage.createFromBuffer(buffer);
          if (!image.isEmpty()) {
            const size = image.getSize();
            width = size.width;
            height = size.height;
            const targetWidth = Math.min(560, size.width || 560);
            const thumb = image.resize({ width: targetWidth, quality: 'good' });
            fs.writeFileSync(
              path.join(this.paths.attachmentsDir, thumbFilename),
              thumb.toJPEG(82)
            );
          }
        } catch {
          /* keep original even if a thumbnail cannot be generated */
        }
        if (!fs.existsSync(path.join(this.paths.attachmentsDir, thumbFilename))) {
          fs.writeFileSync(path.join(this.paths.attachmentsDir, thumbFilename), buffer);
        }

        const row: ImageRow = {
          id,
          tradeId,
          filename,
          thumbFilename,
          caption: '',
          category: 'other',
          sortOrder: sortOrder++,
          width,
          height,
          createdAt: new Date().toISOString(),
        };
        this.db.orm.insert(tradeImagesTable).values(row).run();
        created.push(this.mapImage(row));
      } catch (error) {
        console.error('Image import failed', error);
        throw error;
      }
    }
    if (created.length > 0) this.db.persist();
    return created;
  }

  updateImage(
    id: string,
    patch: Partial<Pick<TradeImage, 'caption' | 'category' | 'sortOrder'>>
  ): TradeImage {
    const row = this.db.orm.select().from(tradeImagesTable).where(eq(tradeImagesTable.id, id)).get();
    if (!row) throw new Error('Screenshot not found.');
    const next = {
      ...row,
      caption: patch.caption ?? row.caption,
      category: patch.category ?? row.category,
      sortOrder: patch.sortOrder ?? row.sortOrder,
    };
    this.db.orm.update(tradeImagesTable).set(next).where(eq(tradeImagesTable.id, id)).run();
    this.db.persist();
    return this.mapImage(next);
  }

  private removeImageFiles(image: TradeImage): void {
    const row = this.db.orm.select().from(tradeImagesTable).where(eq(tradeImagesTable.id, image.id)).get();
    if (!row) return;
    for (const name of [row.filename, row.thumbFilename]) {
      const full = path.join(this.paths.attachmentsDir, name);
      try {
        if (fs.existsSync(full)) fs.unlinkSync(full);
      } catch {
        /* ignore */
      }
    }
  }

  deleteImage(id: string): void {
    const row = this.db.orm.select().from(tradeImagesTable).where(eq(tradeImagesTable.id, id)).get();
    if (!row) return;
    this.removeImageFiles(this.mapImage(row));
    this.db.orm.delete(tradeImagesTable).where(eq(tradeImagesTable.id, id)).run();
    this.db.persist();
  }

  /* -------------------------------- imports ------------------------------- */

  importCommit(
    trades: TradeInput[],
    meta: {
      filename: string;
      kind: string;
      accountId: string;
      rowsRead: number;
      skipped: number;
      issues: ImportIssue[];
    }
  ): ImportResult {
    if (!trades.length) throw new Error('There are no new trades to import.');
    const instruments = this.listInstruments();
    const account = this.listAccounts().find((a) => a.id === meta.accountId);
    if (!account) throw new Error('Select a valid account for this import.');

    const existingKeys = new Set(
      this.db.orm.select({ key: tradesTable.dedupeKey }).from(tradesTable).all().map((r) => r.key)
    );
    const batchId = uid();
    const now = new Date().toISOString();
    const issues = [...meta.issues];
    const rows: TradeRow[] = [];
    let duplicates = 0;

    for (const trade of trades) {
      const instrument = instruments.find((i) => i.symbol === trade.symbol.toUpperCase());
      if (!instrument) {
        issues.push({ file: meta.filename, row: 0, message: `Unknown instrument ${trade.symbol}`, severity: 'error' });
        continue;
      }
      const computed = computeTradeMetrics(trade, instrument);
      if (existingKeys.has(computed.dedupeKey)) {
        duplicates++;
        continue;
      }
      existingKeys.add(computed.dedupeKey);
      rows.push({
        id: uid(),
        accountId: trade.accountId,
        symbol: instrument.symbol,
        direction: trade.direction,
        quantity: trade.quantity,
        entryPrice: trade.entryPrice,
        exitPrice: trade.exitPrice,
        entryTime: new Date(trade.entryTime).toISOString(),
        exitTime: new Date(trade.exitTime).toISOString(),
        stopLoss: trade.stopLoss ?? null,
        takeProfit: trade.takeProfit ?? null,
        fees: roundMoney(trade.fees ?? 0),
        grossPnl: computed.grossPnl,
        netPnl: computed.netPnl,
        brokerPnl: trade.brokerPnl ?? null,
        pnlOverride: null,
        points: computed.points,
        ticks: computed.ticks,
        riskAmount: computed.riskAmount,
        rMultiple: computed.rMultiple,
        strategyId: trade.strategyId ?? null,
        session: trade.session ?? null,
        setupQuality: trade.setupQuality ?? null,
        grade: trade.grade ?? null,
        emotion: trade.emotion ?? null,
        mistakes: JSON.stringify(trade.mistakes ?? []),
        lessons: trade.lessons ?? '',
        tags: JSON.stringify(trade.tags ?? []),
        notes: trade.notes ?? '',
        reviewed: 0,
        dedupeKey: computed.dedupeKey,
        importBatchId: batchId,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (!rows.length) {
      throw new Error(
        duplicates > 0
          ? 'Every row in this file is already in the journal. Nothing was imported.'
          : 'No valid trades were found to import.'
      );
    }

    this.db.orm
      .insert(importBatchesTable)
      .values({
        id: batchId,
        filename: meta.filename,
        format: meta.kind,
        accountId: meta.accountId,
        importedAt: now,
        rowCount: meta.rowsRead,
        tradeCount: rows.length,
        skippedCount: meta.skipped + duplicates,
        status: 'imported',
        kind: meta.kind,
      })
      .run();

    this.db.raw.exec('BEGIN');
    try {
      for (const row of rows) this.db.orm.insert(tradesTable).values(row).run();
      this.db.raw.exec('COMMIT');
    } catch (error) {
      this.db.raw.exec('ROLLBACK');
      throw error;
    }
    this.db.persist();

    return {
      batchId,
      imported: rows.length,
      duplicates,
      skipped: meta.skipped,
      issues,
      totals: {
        netPnl: roundMoney(rows.reduce((sum, row) => sum + row.netPnl, 0)),
        fees: roundMoney(rows.reduce((sum, row) => sum + row.fees, 0)),
      },
    };
  }

  listImports(): ImportBatch[] {
    return this.db.orm
      .select()
      .from(importBatchesTable)
      .all()
      .map((row: ImportBatchRow) => ({
        id: row.id,
        filename: row.filename,
        format: row.format,
        accountId: row.accountId,
        importedAt: row.importedAt,
        rowCount: row.rowCount,
        tradeCount: row.tradeCount,
        skippedCount: row.skippedCount,
        status: row.status,
        kind: row.kind,
      }))
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  }

  undoImport(batchId: string): void {
    const batch = this.db.orm
      .select()
      .from(importBatchesTable)
      .where(eq(importBatchesTable.id, batchId))
      .get();
    if (!batch) throw new Error('Import batch not found.');
    if (batch.status === 'undone') throw new Error('This import has already been undone.');

    const tradeIds = this.db.orm
      .select({ id: tradesTable.id })
      .from(tradesTable)
      .where(eq(tradesTable.importBatchId, batchId))
      .all()
      .map((r) => r.id);

    if (tradeIds.length > 0) {
      const images = this.db.orm
        .select()
        .from(tradeImagesTable)
        .where(inArray(tradeImagesTable.tradeId, tradeIds))
        .all();
      for (const image of images) this.removeImageFiles(this.mapImage(image));
      this.db.orm.delete(tradeImagesTable).where(inArray(tradeImagesTable.tradeId, tradeIds)).run();
      this.db.orm.delete(tradesTable).where(inArray(tradesTable.id, tradeIds)).run();
    }
    this.db.orm
      .update(importBatchesTable)
      .set({ status: 'undone' })
      .where(eq(importBatchesTable.id, batchId))
      .run();
    this.db.persist();
  }

  /* ------------------------------ categories ------------------------------ */

  listMistakeCategories(): string[] {
    return this.db.orm
      .select()
      .from(mistakeCategoriesTable)
      .all()
      .map((r) => r.name)
      .sort((a, b) => a.localeCompare(b));
  }

  saveMistakeCategory(name: string): string[] {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Category name is required.');
    this.db.orm
      .insert(mistakeCategoriesTable)
      .values({ name: trimmed, createdAt: new Date().toISOString() })
      .onConflictDoNothing()
      .run();
    this.db.persist();
    return this.listMistakeCategories();
  }

  /* -------------------------------- exports ------------------------------- */

  exportTradesCsv(destination: string): { ok: boolean; path?: string } {
    const accounts = new Map(this.listAccounts().map((a) => [a.id, a.name]));
    const strategies = new Map(this.listStrategies().map((s) => [s.id, s.name]));
    const rows = this.listTrades().map((trade) => ({
      Date: trade.exitTime,
      Account: accounts.get(trade.accountId) ?? '',
      Instrument: trade.symbol,
      Direction: trade.direction,
      Contracts: trade.quantity,
      'Entry Time': trade.entryTime,
      'Entry Price': trade.entryPrice,
      'Exit Time': trade.exitTime,
      'Exit Price': trade.exitPrice,
      Points: trade.points,
      Ticks: trade.ticks,
      'Gross P&L': trade.grossPnl,
      Fees: trade.fees,
      'Net P&L': trade.pnlOverride ?? trade.netPnl,
      'Broker P&L': trade.brokerPnl ?? '',
      'Risk ($)': trade.riskAmount ?? '',
      'R Multiple': trade.rMultiple ?? '',
      Strategy: trade.strategyId ? strategies.get(trade.strategyId) ?? '' : '',
      Session: trade.session ?? '',
      Grade: trade.grade ?? '',
      Emotion: trade.emotion ?? '',
      Quality: trade.setupQuality ?? '',
      Mistakes: trade.mistakes.join('; '),
      Tags: trade.tags.join('; '),
      Lessons: trade.lessons,
      Notes: trade.notes,
      Reviewed: trade.reviewed ? 'Yes' : 'No',
    }));
    const csv = Papa.unparse(rows);
    fs.writeFileSync(destination, csv, 'utf8');
    return { ok: true, path: destination };
  }

  /* -------------------------------- backups ------------------------------- */

  createBackup(destinationRoot?: string): { ok: boolean; path?: string } {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const dir = path.join(destinationRoot ?? this.paths.backupsDir, `HTT-backup-${stamp}`);
    fs.mkdirSync(dir, { recursive: true });
    this.db.persist();
    fs.copyFileSync(this.paths.dbFile, path.join(dir, 'journal.db'));
    if (fs.existsSync(this.paths.attachmentsDir)) {
      fs.cpSync(this.paths.attachmentsDir, path.join(dir, 'attachments'), { recursive: true });
    }
    fs.writeFileSync(
      path.join(dir, 'manifest.json'),
      JSON.stringify(
        {
          product: 'HIGH TIMES TRADINGS JOURNAL',
          appVersion: process.env.npm_package_version ?? '1.0.0',
          createdAt: new Date().toISOString(),
          tradeCount: this.listTrades().length,
          accountCount: this.listAccounts().length,
          imageCount: this.listImages().length,
          schemaVersion: 1,
        },
        null,
        2
      )
    );
    return { ok: true, path: dir };
  }

  dbInfo(): DatabaseInfo {
    const size = fs.existsSync(this.paths.dbFile) ? fs.statSync(this.paths.dbFile).size : 0;
    return {
      path: this.paths.dbFile,
      sizeBytes: size,
      tradeCount: this.listTrades().length,
      imageCount: this.listImages().length,
      accountCount: this.listAccounts().length,
      dataDir: this.paths.dataDir,
      backupDir: this.paths.backupsDir,
    };
  }

  wipeJournal(): void {
    const images = this.db.orm.select().from(tradeImagesTable).all();
    for (const image of images) this.removeImageFiles(this.mapImage(image));
    this.db.orm.delete(tradeImagesTable).run();
    this.db.orm.delete(tradesTable).run();
    this.db.orm.delete(reviewsTable).run();
    this.db.orm.delete(importBatchesTable).run();
    this.db.persist();
  }
}
