import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const accountsTable = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  firm: text('firm').notNull().default(''),
  externalAccountId: text('external_account_id').notNull().default(''),
  type: text('type').notNull().default('personal'),
  startingBalance: real('starting_balance').notNull().default(0),
  profitTarget: real('profit_target'),
  maxLoss: real('max_loss'),
  dailyLossLimit: real('daily_loss_limit'),
  consistencyPct: real('consistency_pct'),
  status: text('status').notNull().default('active'),
  currency: text('currency').notNull().default('USD'),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const instrumentsTable = sqliteTable('instruments', {
  symbol: text('symbol').primaryKey(),
  name: text('name').notNull(),
  tickSize: real('tick_size').notNull(),
  tickValue: real('tick_value').notNull(),
  pointValue: real('point_value').notNull(),
  defaultFees: real('default_fees').notNull().default(0),
  sector: text('sector').notNull().default(''),
  isCustom: integer('is_custom').notNull().default(0),
});

export const strategiesTable = sqliteTable('strategies', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  entryRules: text('entry_rules').notNull().default(''),
  exitRules: text('exit_rules').notNull().default(''),
  riskManagement: text('risk_management').notNull().default(''),
  confluences: text('confluences').notNull().default(''),
  sessions: text('sessions').notNull().default('[]'),
  instruments: text('instruments').notNull().default('[]'),
  checklist: text('checklist').notNull().default('[]'),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const tradesTable = sqliteTable('trades', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  symbol: text('symbol').notNull(),
  direction: text('direction').notNull(),
  quantity: real('quantity').notNull(),
  entryPrice: real('entry_price').notNull(),
  exitPrice: real('exit_price').notNull(),
  entryTime: text('entry_time').notNull(),
  exitTime: text('exit_time').notNull(),
  stopLoss: real('stop_loss'),
  takeProfit: real('take_profit'),
  fees: real('fees').notNull().default(0),
  grossPnl: real('gross_pnl').notNull().default(0),
  netPnl: real('net_pnl').notNull().default(0),
  brokerPnl: real('broker_pnl'),
  pnlOverride: real('pnl_override'),
  points: real('points').notNull().default(0),
  ticks: real('ticks').notNull().default(0),
  riskAmount: real('risk_amount'),
  rMultiple: real('r_multiple'),
  strategyId: text('strategy_id'),
  session: text('session'),
  setupQuality: integer('setup_quality'),
  grade: text('grade'),
  emotion: text('emotion'),
  mistakes: text('mistakes').notNull().default('[]'),
  lessons: text('lessons').notNull().default(''),
  tags: text('tags').notNull().default('[]'),
  notes: text('notes').notNull().default(''),
  reviewed: integer('reviewed').notNull().default(0),
  dedupeKey: text('dedupe_key').notNull(),
  importBatchId: text('import_batch_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const tradeImagesTable = sqliteTable('trade_images', {
  id: text('id').primaryKey(),
  tradeId: text('trade_id').notNull(),
  filename: text('filename').notNull(),
  thumbFilename: text('thumb_filename').notNull(),
  caption: text('caption').notNull().default(''),
  category: text('category').notNull().default('other'),
  sortOrder: integer('sort_order').notNull().default(0),
  width: integer('width'),
  height: integer('height'),
  createdAt: text('created_at').notNull(),
});

export const reviewsTable = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  date: text('date').notNull(),
  scope: text('scope').notNull().default('daily'),
  accountId: text('account_id'),
  wentWell: text('went_well').notNull().default(''),
  wentWrong: text('went_wrong').notNull().default(''),
  planAdherence: integer('plan_adherence'),
  emotionalState: text('emotional_state').notNull().default(''),
  bestSetup: text('best_setup').notNull().default(''),
  biggestMistake: text('biggest_mistake').notNull().default(''),
  lessons: text('lessons').notNull().default(''),
  nextSession: text('next_session').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const importBatchesTable = sqliteTable('import_batches', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  format: text('format').notNull().default(''),
  accountId: text('account_id'),
  importedAt: text('imported_at').notNull(),
  rowCount: integer('row_count').notNull().default(0),
  tradeCount: integer('trade_count').notNull().default(0),
  skippedCount: integer('skipped_count').notNull().default(0),
  status: text('status').notNull().default('imported'),
  kind: text('kind').notNull().default('trades'),
});

export const settingsTable = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const mistakeCategoriesTable = sqliteTable('mistake_categories', {
  name: text('name').primaryKey(),
  createdAt: text('created_at').notNull(),
});

export const schema = {
  accountsTable,
  instrumentsTable,
  strategiesTable,
  tradesTable,
  tradeImagesTable,
  reviewsTable,
  importBatchesTable,
  settingsTable,
  mistakeCategoriesTable,
};

export type TradeRow = typeof tradesTable.$inferSelect;
export type AccountRow = typeof accountsTable.$inferSelect;
export type StrategyRow = typeof strategiesTable.$inferSelect;
export type ReviewRow = typeof reviewsTable.$inferSelect;
export type ImageRow = typeof tradeImagesTable.$inferSelect;
export type ImportBatchRow = typeof importBatchesTable.$inferSelect;
