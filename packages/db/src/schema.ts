import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * MULTI-TENANT RULES
 * ------------------
 * Every table that stores customer content carries `user_id`. Every read and
 * write in the application filters on it, and row-level security (see
 * migrations.ts) provides a second, database-enforced boundary.
 *
 * Monetary and price columns use double precision so stored values are exactly
 * the IEEE-754 numbers the calculation engine produced. Aggregates are rounded
 * with roundMoney() at each step; no value is re-derived from a formatted
 * string.
 */

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name').notNull().default(''),
    role: text('role').notNull().default('customer'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    mfaSecret: text('mfa_secret'),
    mfaEnabled: boolean('mfa_enabled').notNull().default(false),
    mfaRecoveryCodes: text('mfa_recovery_codes').array().notNull().default([]),
    mfaLastCounter: integer('mfa_last_counter').notNull().default(0),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    suspendedReason: text('suspended_reason'),
    timezone: text('timezone').notNull().default('America/New_York'),
    currency: text('currency').notNull().default('USD'),
    sessionEnd: text('session_end').notNull().default('17:00'),
    sessionStart: text('session_start').notNull().default('18:00'),
    storageAllowanceBytes: doublePrecision('storage_allowance_bytes')
      .notNull()
      .default(2 * 1024 * 1024 * 1024),
    featureFlags: jsonb('feature_flags').$type<Record<string, boolean>>().notNull().default({}),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)]
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    userAgent: text('user_agent').notNull().default(''),
    ipAddress: text('ip_address').notNull().default(''),
    deviceLabel: text('device_label').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_idx').on(table.userId, table.expiresAt),
  ]
);

/** Email verification, password reset and owner-invite tokens. */
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('auth_tokens_hash_unique').on(table.tokenHash),
    index('auth_tokens_user_idx').on(table.userId, table.kind),
  ]
);

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    plan: text('plan').notNull(),
    status: text('status').notNull().default('incomplete'),
    provider: text('provider').notNull().default('stripe'),
    providerCustomerId: text('provider_customer_id'),
    providerSubscriptionId: text('provider_subscription_id'),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true }),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    trialReminderSentAt: timestamp('trial_reminder_sent_at', { withTimezone: true }),
    lastInvoiceStatus: text('last_invoice_status'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('subscriptions_user_unique').on(table.userId),
    uniqueIndex('subscriptions_provider_id_unique').on(table.providerSubscriptionId),
    index('subscriptions_status_idx').on(table.status, table.currentPeriodEnd),
  ]
);

/** Idempotency ledger for verified provider webhooks. */
export const billingEvents = pgTable(
  'billing_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    provider: text('provider').notNull().default('stripe'),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    result: text('result'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('billing_events_unique').on(table.provider, table.eventId)]
);

export const tradingAccounts = pgTable(
  'trading_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    firm: text('firm').notNull().default(''),
    externalAccountId: text('external_account_id').notNull().default(''),
    type: text('type').notNull().default('personal'),
    startingBalance: doublePrecision('starting_balance').notNull().default(0),
    profitTarget: doublePrecision('profit_target'),
    maxLoss: doublePrecision('max_loss'),
    dailyLossLimit: doublePrecision('daily_loss_limit'),
    consistencyPct: doublePrecision('consistency_pct'),
    status: text('status').notNull().default('active'),
    currency: text('currency').notNull().default('USD'),
    notes: text('notes').notNull().default(''),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('trading_accounts_user_idx').on(table.userId, table.createdAt)]
);

export const instruments = pgTable(
  'instruments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    symbol: text('symbol').notNull(),
    name: text('name').notNull().default(''),
    assetClass: text('asset_class').notNull().default('custom'),
    tickSize: doublePrecision('tick_size').notNull().default(0.01),
    tickValue: doublePrecision('tick_value').notNull().default(0.01),
    pointValue: doublePrecision('point_value').notNull().default(1),
    pipSize: doublePrecision('pip_size'),
    lotSize: doublePrecision('lot_size'),
    contractMultiplier: doublePrecision('contract_multiplier'),
    currency: text('currency').notNull().default('USD'),
    defaultFees: doublePrecision('default_fees').notNull().default(0),
    sector: text('sector').notNull().default(''),
    notes: text('notes').notNull().default(''),
    isCustom: boolean('is_custom').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('instruments_user_symbol_unique').on(table.userId, table.symbol)]
);

export const strategies = pgTable(
  'strategies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    entryRules: text('entry_rules').notNull().default(''),
    exitRules: text('exit_rules').notNull().default(''),
    riskManagement: text('risk_management').notNull().default(''),
    confluences: text('confluences').notNull().default(''),
    sessions: jsonb('sessions').$type<string[]>().notNull().default([]),
    instruments: jsonb('instruments').$type<string[]>().notNull().default([]),
    checklist: jsonb('checklist').$type<string[]>().notNull().default([]),
    notes: text('notes').notNull().default(''),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('strategies_user_idx').on(table.userId, table.createdAt)]
);

export const trades = pgTable(
  'trades',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => tradingAccounts.id, { onDelete: 'cascade' }),
    strategyId: uuid('strategy_id').references(() => strategies.id, { onDelete: 'set null' }),
    importBatchId: uuid('import_batch_id'),
    symbol: text('symbol').notNull(),
    assetClass: text('asset_class').notNull().default('future'),
    direction: text('direction').notNull(),
    quantity: doublePrecision('quantity').notNull(),
    entryPrice: doublePrecision('entry_price').notNull(),
    exitPrice: doublePrecision('exit_price').notNull(),
    entryTime: timestamp('entry_time', { withTimezone: true }).notNull(),
    exitTime: timestamp('exit_time', { withTimezone: true }).notNull(),
    stopLoss: doublePrecision('stop_loss'),
    takeProfit: doublePrecision('take_profit'),
    fees: doublePrecision('fees').notNull().default(0),
    financing: doublePrecision('financing').notNull().default(0),
    swap: doublePrecision('swap').notNull().default(0),
    funding: doublePrecision('funding').notNull().default(0),
    fxRate: doublePrecision('fx_rate').notNull().default(1),
    grossPnl: doublePrecision('gross_pnl').notNull().default(0),
    netPnl: doublePrecision('net_pnl').notNull().default(0),
    brokerPnl: doublePrecision('broker_pnl'),
    pnlOverride: doublePrecision('pnl_override'),
    points: doublePrecision('points').notNull().default(0),
    ticks: doublePrecision('ticks').notNull().default(0),
    riskAmount: doublePrecision('risk_amount'),
    rMultiple: doublePrecision('r_multiple'),
    session: text('session'),
    setupQuality: integer('setup_quality'),
    grade: text('grade'),
    emotion: text('emotion'),
    mistakes: jsonb('mistakes').$type<string[]>().notNull().default([]),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    lessons: text('lessons').notNull().default(''),
    notes: text('notes').notNull().default(''),
    reviewed: boolean('reviewed').notNull().default(false),
    dedupeKey: text('dedupe_key').notNull(),
    source: text('source').notNull().default('manual'),
    calculatorVersion: text('calculator_version').notNull().default('2.0.0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('trades_user_dedupe_unique').on(table.userId, table.dedupeKey),
    index('trades_user_exit_idx').on(table.userId, table.exitTime),
    index('trades_user_account_idx').on(table.userId, table.accountId, table.exitTime),
    index('trades_user_symbol_idx').on(table.userId, table.symbol),
    index('trades_user_strategy_idx').on(table.userId, table.strategyId),
    index('trades_import_batch_idx').on(table.importBatchId),
  ]
);

export const tradeImages = pgTable(
  'trade_images',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tradeId: uuid('trade_id')
      .notNull()
      .references(() => trades.id, { onDelete: 'cascade' }),
    storageKey: text('storage_key').notNull(),
    thumbKey: text('thumb_key'),
    caption: text('caption').notNull().default(''),
    category: text('category').notNull().default('other'),
    sortOrder: integer('sort_order').notNull().default(0),
    byteSize: doublePrecision('byte_size').notNull().default(0),
    contentType: text('content_type').notNull().default('image/webp'),
    width: integer('width'),
    height: integer('height'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('trade_images_user_trade_idx').on(table.userId, table.tradeId, table.sortOrder),
    uniqueIndex('trade_images_key_unique').on(table.storageKey),
  ]
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').references(() => tradingAccounts.id, { onDelete: 'set null' }),
    date: text('date').notNull(),
    scope: text('scope').notNull().default('daily'),
    wentWell: text('went_well').notNull().default(''),
    wentWrong: text('went_wrong').notNull().default(''),
    planAdherence: integer('plan_adherence'),
    emotionalState: text('emotional_state').notNull().default(''),
    bestSetup: text('best_setup').notNull().default(''),
    biggestMistake: text('biggest_mistake').notNull().default(''),
    lessons: text('lessons').notNull().default(''),
    nextSession: text('next_session').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('reviews_user_scope_date_unique').on(table.userId, table.scope, table.date),
    index('reviews_user_date_idx').on(table.userId, table.date),
  ]
);

export const importBatches = pgTable(
  'import_batches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id').references(() => tradingAccounts.id, { onDelete: 'set null' }),
    filename: text('filename').notNull(),
    format: text('format').notNull().default('generic'),
    kind: text('kind').notNull().default('trades'),
    rowCount: integer('row_count').notNull().default(0),
    tradeCount: integer('trade_count').notNull().default(0),
    skippedCount: integer('skipped_count').notNull().default(0),
    status: text('status').notNull().default('committed'),
    mapping: jsonb('mapping').$type<Record<string, string>>().notNull().default({}),
    issues: jsonb('issues').$type<unknown[]>().notNull().default([]),
    originalPreview: jsonb('original_preview').$type<unknown[]>().notNull().default([]),
    committedAt: timestamp('committed_at', { withTimezone: true }),
    reversedAt: timestamp('reversed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('import_batches_user_idx').on(table.userId, table.createdAt)]
);

export const notebookEntries = pgTable(
  'notebook_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default(''),
    body: text('body').notNull().default(''),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    pinned: boolean('pinned').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('notebook_user_idx').on(table.userId, table.updatedAt)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    actorRole: text('actor_role').notNull().default('system'),
    action: text('action').notNull(),
    targetType: text('target_type').notNull().default(''),
    targetId: text('target_id').notNull().default(''),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt), index('audit_logs_actor_idx').on(table.actorId)]
);

export const securityEvents = pgTable(
  'security_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    kind: text('kind').notNull(),
    severity: text('severity').notNull().default('info'),
    detail: text('detail').notNull().default(''),
    ipAddress: text('ip_address').notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('security_events_created_idx').on(table.createdAt), index('security_events_kind_idx').on(table.kind)]
);

export const supportMessages = pgTable(
  'support_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull().default(''),
    email: text('email').notNull(),
    subject: text('subject').notNull().default(''),
    message: text('message').notNull(),
    status: text('status').notNull().default('open'),
    adminReply: text('admin_reply').notNull().default(''),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
    repliedBy: uuid('replied_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [index('support_messages_status_idx').on(table.status, table.createdAt)]
);

/** Per-customer reusable header mappings for CSV imports. */
export const importMappingTemplates = pgTable(
  'import_mapping_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    kind: text('kind').notNull().default('trades'),
    mapping: jsonb('mapping').$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('import_mapping_templates_user_name_unique').on(table.userId, table.name)]
);

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
});
