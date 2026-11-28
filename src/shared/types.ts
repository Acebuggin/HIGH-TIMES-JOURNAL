export type Direction = 'long' | 'short';
export type AccountType = 'evaluation' | 'funded' | 'personal' | 'simulated';
export type AccountStatus = 'active' | 'passed' | 'failed' | 'archived';
export type ReviewScope = 'daily' | 'weekly' | 'monthly';

export type ImageCategory =
  | 'before-entry'
  | 'entry'
  | 'management'
  | 'exit'
  | 'higher-timeframe'
  | 'setup'
  | 'mistake'
  | 'other';

export interface Account {
  id: string;
  name: string;
  firm: string;
  externalAccountId: string;
  type: AccountType;
  startingBalance: number;
  profitTarget: number | null;
  maxLoss: number | null;
  dailyLossLimit: number | null;
  consistencyPct: number | null;
  status: AccountStatus;
  currency: string;
  notes: string;
  createdAt: string;
}

export interface Instrument {
  symbol: string;
  name: string;
  tickSize: number;
  tickValue: number;
  pointValue: number;
  defaultFees: number;
  sector: string;
  isCustom: boolean;
}

export interface Strategy {
  id: string;
  name: string;
  description: string;
  entryRules: string;
  exitRules: string;
  riskManagement: string;
  confluences: string;
  sessions: string[];
  instruments: string[];
  checklist: string[];
  notes: string;
  createdAt: string;
}

export interface Trade {
  id: string;
  accountId: string;
  symbol: string;
  direction: Direction;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: string;
  exitTime: string;
  stopLoss: number | null;
  takeProfit: number | null;
  fees: number;
  grossPnl: number;
  netPnl: number;
  brokerPnl: number | null;
  pnlOverride: number | null;
  points: number;
  ticks: number;
  riskAmount: number | null;
  rMultiple: number | null;
  strategyId: string | null;
  session: string | null;
  setupQuality: number | null;
  grade: string | null;
  emotion: string | null;
  mistakes: string[];
  lessons: string;
  tags: string[];
  notes: string;
  reviewed: boolean;
  dedupeKey: string;
  importBatchId: string | null;
  createdAt: string;
  updatedAt: string;
  imageCount?: number;
  thumbUrl?: string | null;
}

export interface TradeImage {
  id: string;
  tradeId: string;
  url: string;
  thumbUrl: string;
  caption: string;
  category: ImageCategory;
  sortOrder: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  symbol?: string;
  exitTime?: string;
  netPnl?: number;
  direction?: Direction;
}

export interface DailyReview {
  id: string;
  date: string;
  scope: ReviewScope;
  accountId: string | null;
  wentWell: string;
  wentWrong: string;
  planAdherence: number | null;
  emotionalState: string;
  bestSetup: string;
  biggestMistake: string;
  lessons: string;
  nextSession: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  timezone: string;
  currency: string;
  dateFormat: string;
  defaultAccountId: string | null;
  defaultInstrument: string;
  defaultFees: number;
  sessionStart: string;
  sessionEnd: string;
  firstDayOfWeek: 0 | 1;
  displayName: string;
  firmName: string;
  defaultRisk: number;
}

export type RangePreset =
  | 'today'
  | '7d'
  | '30d'
  | '90d'
  | 'mtd'
  | 'ytd'
  | 'all'
  | 'custom';

export interface DateRange {
  preset: RangePreset;
  from: string | null;
  to: string | null;
}

export interface Filters {
  accountId: string;
  instrument: string;
  strategyId: string;
  range: DateRange;
}

export interface TradeInput {
  accountId: string;
  symbol: string;
  direction: Direction;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: string;
  exitTime: string;
  stopLoss?: number | null;
  takeProfit?: number | null;
  fees?: number;
  brokerPnl?: number | null;
  pnlOverride?: number | null;
  strategyId?: string | null;
  session?: string | null;
  setupQuality?: number | null;
  grade?: string | null;
  emotion?: string | null;
  mistakes?: string[];
  lessons?: string;
  tags?: string[];
  notes?: string;
  reviewed?: boolean;
}

export interface TradePatch extends TradeInput {
  id: string;
}

export interface ReviewInput {
  id?: string;
  date: string;
  scope: ReviewScope;
  accountId: string | null;
  wentWell?: string;
  wentWrong?: string;
  planAdherence?: number | null;
  emotionalState?: string;
  bestSetup?: string;
  biggestMistake?: string;
  lessons?: string;
  nextSession?: string;
  notes?: string;
}

export interface CalendarDay {
  date: string;
  netPnl: number;
  grossPnl: number;
  fees: number;
  trades: number;
  wins: number;
  losses: number;
  winRate: number | null;
  skipped: boolean;
  screenshots: number;
  hasReview: boolean;
}

export interface EquityPoint {
  t: string;
  equity: number;
  pnl: number;
  tradeId: string;
}

export interface Summary {
  count: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number | null;
  netPnl: number;
  grossPnl: number;
  fees: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  avgWin: number | null;
  avgLoss: number | null;
  expectancy: number;
  maxDrawdown: number;
  bestTrade: number;
  worstTrade: number;
  avgHoldMs: number | null;
  totalVolume: number;
  avgR: number | null;
  rSample: number;
  streak: { type: 'win' | 'loss' | 'none'; count: number };
  bestDay: { date: string; pnl: number } | null;
  worstDay: { date: string; pnl: number } | null;
  tradingDays: number;
  avgDaily: number;
  maxDrawdownPct: number | null;
}

export interface BreakdownRow {
  key: string;
  label: string;
  count: number;
  wins: number;
  losses: number;
  winRate: number | null;
  netPnl: number;
  avgPnl: number;
  profitFactor: number | null;
  volume: number;
  rSample: number;
  avgR: number | null;
}

export interface ImportFile {
  name: string;
  text: string;
}

export type ImportKind = 'executions' | 'trades' | 'unknown';

export type ImportField =
  | 'symbol'
  | 'side'
  | 'quantity'
  | 'price'
  | 'entryPrice'
  | 'exitPrice'
  | 'time'
  | 'entryTime'
  | 'exitTime'
  | 'fees'
  | 'pnl'
  | 'stopLoss'
  | 'takeProfit'
  | 'strategy'
  | 'notes'
  | 'tags';

export interface ImportMapping {
  symbol?: string;
  side?: string;
  quantity?: string;
  price?: string;
  entryPrice?: string;
  exitPrice?: string;
  time?: string;
  entryTime?: string;
  exitTime?: string;
  fees?: string;
  pnl?: string;
  stopLoss?: string;
  takeProfit?: string;
  strategy?: string;
  notes?: string;
  tags?: string;
}

export interface ImportIssue {
  file: string;
  row: number;
  message: string;
  severity: 'warning' | 'error';
}

export interface ImportAnalysis {
  fileName: string;
  headers: string[];
  sample: Record<string, string>[];
  rowCount: number;
  delimiter: string;
  kind: ImportKind;
  formatLabel: string;
  mapping: ImportMapping;
}

export interface ImportOptions {
  accountId: string;
  timezone: string;
  defaultFees: number;
  strategyId: string | null;
  session: string | null;
  commissionMode: 'from-file' | 'default' | 'none';
}

export interface OpenPosition {
  symbol: string;
  direction: Direction;
  quantity: number;
  avgPrice: number;
  fees: number;
}

export interface ImportPreview {
  trades: TradeInput[];
  issues: ImportIssue[];
  openPositions: OpenPosition[];
  duplicates: TradeInput[];
  skippedRows: number;
  rowsRead: number;
  kind: ImportKind;
  totals: { netPnl: number; grossPnl: number; fees: number; count: number };
}

export interface ImportResult {
  batchId: string;
  imported: number;
  duplicates: number;
  skipped: number;
  issues: ImportIssue[];
  totals: { netPnl: number; fees: number };
}

export interface ImportBatch {
  id: string;
  filename: string;
  format: string;
  accountId: string | null;
  importedAt: string;
  rowCount: number;
  tradeCount: number;
  skippedCount: number;
  status: string;
  kind: string;
}

export interface TradeDetail extends Trade {
  images: TradeImage[];
}

export interface DatabaseInfo {
  path: string;
  sizeBytes: number;
  tradeCount: number;
  imageCount: number;
  accountCount: number;
  dataDir: string;
  backupDir: string;
}

export interface Bootstrap {
  settings: Settings;
  accounts: Account[];
  instruments: Instrument[];
  strategies: Strategy[];
  reviews: DailyReview[];
  mistakeCategories: string[];
  tradeCount: number;
  dbPath: string;
  appVersion: string;
  platform: string;
  electron: string;
  dataDir: string;
}

export interface JournalApi {
  bootstrap(): Promise<Bootstrap>;
  listTrades(): Promise<Trade[]>;
  getTrade(id: string): Promise<TradeDetail>;
  saveTrade(input: TradeInput | TradePatch): Promise<Trade>;
  deleteTrade(id: string): Promise<void>;
  duplicateTrade(id: string): Promise<Trade>;
  setReviewed(ids: string[], reviewed: boolean): Promise<void>;
  saveAccount(account: Partial<Account> & { id?: string }): Promise<Account>;
  deleteAccount(id: string): Promise<void>;
  saveStrategy(strategy: Partial<Strategy> & { id?: string }): Promise<Strategy>;
  deleteStrategy(id: string): Promise<void>;
  saveReview(review: ReviewInput): Promise<DailyReview>;
  deleteReview(id: string): Promise<void>;
  listImages(): Promise<TradeImage[]>;
  addImages(
    tradeId: string,
    files: { path?: string; name: string; dataUrl?: string }[]
  ): Promise<TradeImage[]>;
  updateImage(
    id: string,
    patch: Partial<Pick<TradeImage, 'caption' | 'category' | 'sortOrder'>>
  ): Promise<TradeImage>;
  deleteImage(id: string): Promise<void>;
  importAnalyze(files: ImportFile[]): Promise<ImportAnalysis[]>;
  importPreview(
    files: ImportFile[],
    analyses: { fileName: string; mapping: ImportMapping }[],
    options: ImportOptions
  ): Promise<ImportPreview>;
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
  ): Promise<ImportResult>;
  listImports(): Promise<ImportBatch[]>;
  undoImport(batchId: string): Promise<void>;
  readCsvFiles(paths: string[]): Promise<ImportFile[]>;
  openFiles(): Promise<string[]>;
  openDirectory(): Promise<string | null>;
  revealPath(path: string): Promise<void>;
  readImageAsDataUrl(path: string): Promise<string>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  saveInstrument(instrument: Instrument): Promise<Instrument>;
  deleteInstrument(symbol: string): Promise<void>;
  saveMistakeCategory(name: string): Promise<string[]>;
  exportTradesCsv(): Promise<{ ok: boolean; path?: string }>;
  createBackup(): Promise<{ ok: boolean; path?: string }>;
  restoreBackup(): Promise<{ ok: boolean; restored?: number; error?: string }>;
  dbInfo(): Promise<DatabaseInfo>;
  wipeData(): Promise<void>;
  uninstallApp(): Promise<{ ok: boolean; error?: string }>;
  onMenuAction(cb: (action: string) => void): () => void;
}
