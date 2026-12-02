export type Direction = 'long' | 'short';

export type AssetClass =
  | 'future'
  | 'forex'
  | 'cfd'
  | 'equity'
  | 'option'
  | 'crypto-spot'
  | 'crypto-perp'
  | 'custom';

export type AccountType = 'evaluation' | 'funded' | 'personal' | 'simulated' | 'backtest';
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
  assetClass: AssetClass;
  /** Minimum price increment quoted by the venue. */
  tickSize: number;
  /** Account-currency value of one tick for one unit of quantity. */
  tickValue: number;
  /** Account-currency value of a 1.0 price move for one unit of quantity. */
  pointValue: number;
  currency: string;
  defaultFees: number;
  sector: string;
  isCustom: boolean;
  /** Forex pip size (0.0001 for most pairs, 0.01 for JPY pairs). */
  pipSize?: number;
  /** Units per lot for forex / CFD contracts. */
  lotSize?: number;
  /** Contract multiplier for options and derivatives. */
  contractMultiplier?: number;
  notes?: string;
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
  assetClass: AssetClass;
  direction: Direction;
  quantity: number;
  entryPrice: number;
  exitPrice: number;
  entryTime: string;
  exitTime: string;
  stopLoss: number | null;
  takeProfit: number | null;
  fees: number;
  financing?: number;
  swap?: number;
  funding?: number;
  grossPnl: number;
  netPnl: number;
  brokerPnl: number | null;
  pnlOverride: number | null;
  points: number;
  ticks: number;
  riskAmount: number | null;
  rMultiple: number | null;
  fxRate: number;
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
  source: 'manual' | 'import' | 'demo' | 'api';
  calculatorVersion: string;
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
  byteSize: number;
  contentType: string;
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
  storageAllowanceBytes: number;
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
  financing?: number;
  swap?: number;
  funding?: number;
  fxRate?: number;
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
  | 'account'
  | 'side'
  | 'quantity'
  | 'price'
  | 'entryPrice'
  | 'exitPrice'
  | 'time'
  | 'entryTime'
  | 'exitTime'
  | 'fees'
  | 'financing'
  | 'swap'
  | 'funding'
  | 'pnl'
  | 'stopLoss'
  | 'takeProfit'
  | 'strategy'
  | 'session'
  | 'grade'
  | 'emotion'
  | 'setupQuality'
  | 'mistakes'
  | 'lessons'
  | 'notes'
  | 'tags'
  | 'reviewed';

export interface ImportMapping {
  symbol?: string;
  account?: string;
  side?: string;
  quantity?: string;
  price?: string;
  entryPrice?: string;
  exitPrice?: string;
  time?: string;
  entryTime?: string;
  exitTime?: string;
  fees?: string;
  financing?: string;
  swap?: string;
  funding?: string;
  pnl?: string;
  stopLoss?: string;
  takeProfit?: string;
  strategy?: string;
  session?: string;
  grade?: string;
  emotion?: string;
  setupQuality?: string;
  mistakes?: string;
  lessons?: string;
  notes?: string;
  tags?: string;
  reviewed?: string;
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
  /** Distinct values of the mapped account column, in first-seen order. */
  sourceAccounts?: string[];
}

export interface ImportOptions {
  accountId: string;
  timezone: string;
  defaultFees: number;
  strategyId: string | null;
  session: string | null;
  commissionMode: 'from-file' | 'default' | 'none';
  /** Optional source-account-name → destination-account-id routing. */
  accountIdsByName?: Record<string, string>;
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
  /** Rows rejected by the service layer for a reason other than duplication. */
  failed?: number;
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

export const CALCULATOR_VERSION = '2.0.0';
