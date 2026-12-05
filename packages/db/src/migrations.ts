/**
 * Schema migrations.
 *
 * Written as explicit DDL (rather than generated at runtime) so the exact SQL
 * applied to production is reviewable in source control. Every customer table
 * carries user_id, and row-level security policies keyed on the
 * `app.user_id` session setting provide a database-enforced second boundary
 * when the application connects as the non-owner `htt_app` role.
 */

export interface Migration {
  id: string;
  statements: string[];
}

const TENANT_TABLES = [
  'sessions',
  'auth_tokens',
  'subscriptions',
  'trading_accounts',
  'instruments',
  'strategies',
  'trades',
  'trade_images',
  'reviews',
  'import_batches',
  'notebook_entries',
] as const;

const rls: string[] = [
  `CREATE ROLE htt_app NOLOGIN`,
  `ALTER TABLE users ENABLE ROW LEVEL SECURITY`,
  `CREATE POLICY users_self ON users USING (id = nullif(current_setting('app.user_id', true), '')::uuid)`,
];

for (const table of TENANT_TABLES) {
  rls.push(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  rls.push(
    `CREATE POLICY ${table}_tenant ON ${table} USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)`
  );
}

export const MIGRATIONS: Migration[] = [
  {
    id: '0001_core',
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL,
        password_hash text NOT NULL,
        display_name text NOT NULL DEFAULT '',
        role text NOT NULL DEFAULT 'customer',
        email_verified_at timestamptz,
        mfa_secret text,
        mfa_enabled boolean NOT NULL DEFAULT false,
        suspended_at timestamptz,
        suspended_reason text,
        timezone text NOT NULL DEFAULT 'America/New_York',
        currency text NOT NULL DEFAULT 'USD',
        session_end text NOT NULL DEFAULT '17:00',
        session_start text NOT NULL DEFAULT '18:00',
        storage_allowance_bytes double precision NOT NULL DEFAULT 2147483648,
        feature_flags jsonb NOT NULL DEFAULT '{}'::jsonb,
        deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (email)`,

      `CREATE TABLE IF NOT EXISTS sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash text NOT NULL,
        user_agent text NOT NULL DEFAULT '',
        ip_address text NOT NULL DEFAULT '',
        device_label text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),
        last_seen_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_hash_unique ON sessions (token_hash)`,
      `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id, expires_at)`,

      `CREATE TABLE IF NOT EXISTS auth_tokens (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind text NOT NULL,
        token_hash text NOT NULL,
        expires_at timestamptz NOT NULL,
        consumed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_hash_unique ON auth_tokens (token_hash)`,
      `CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON auth_tokens (user_id, kind)`,

      `CREATE TABLE IF NOT EXISTS subscriptions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan text NOT NULL,
        status text NOT NULL DEFAULT 'incomplete',
        provider text NOT NULL DEFAULT 'stripe',
        provider_customer_id text,
        provider_subscription_id text,
        current_period_start timestamptz,
        current_period_end timestamptz,
        cancel_at_period_end boolean NOT NULL DEFAULT false,
        canceled_at timestamptz,
        trial_ends_at timestamptz,
        last_invoice_status text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_user_unique ON subscriptions (user_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_id_unique ON subscriptions (provider_subscription_id)`,
      `CREATE INDEX IF NOT EXISTS subscriptions_status_idx ON subscriptions (status, current_period_end)`,

      `CREATE TABLE IF NOT EXISTS billing_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        provider text NOT NULL DEFAULT 'stripe',
        event_id text NOT NULL,
        event_type text NOT NULL,
        payload jsonb NOT NULL,
        processed_at timestamptz,
        result text,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS billing_events_unique ON billing_events (provider, event_id)`,

      `CREATE TABLE IF NOT EXISTS trading_accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        firm text NOT NULL DEFAULT '',
        external_account_id text NOT NULL DEFAULT '',
        type text NOT NULL DEFAULT 'personal',
        starting_balance double precision NOT NULL DEFAULT 0,
        profit_target double precision,
        max_loss double precision,
        daily_loss_limit double precision,
        consistency_pct double precision,
        status text NOT NULL DEFAULT 'active',
        currency text NOT NULL DEFAULT 'USD',
        notes text NOT NULL DEFAULT '',
        archived_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS trading_accounts_user_idx ON trading_accounts (user_id, created_at)`,

      `CREATE TABLE IF NOT EXISTS instruments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        symbol text NOT NULL,
        name text NOT NULL DEFAULT '',
        asset_class text NOT NULL DEFAULT 'custom',
        tick_size double precision NOT NULL DEFAULT 0.01,
        tick_value double precision NOT NULL DEFAULT 0.01,
        point_value double precision NOT NULL DEFAULT 1,
        pip_size double precision,
        lot_size double precision,
        contract_multiplier double precision,
        currency text NOT NULL DEFAULT 'USD',
        default_fees double precision NOT NULL DEFAULT 0,
        sector text NOT NULL DEFAULT '',
        notes text NOT NULL DEFAULT '',
        is_custom boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS instruments_user_symbol_unique ON instruments (user_id, symbol)`,

      `CREATE TABLE IF NOT EXISTS strategies (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        entry_rules text NOT NULL DEFAULT '',
        exit_rules text NOT NULL DEFAULT '',
        risk_management text NOT NULL DEFAULT '',
        confluences text NOT NULL DEFAULT '',
        sessions jsonb NOT NULL DEFAULT '[]'::jsonb,
        instruments jsonb NOT NULL DEFAULT '[]'::jsonb,
        checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
        notes text NOT NULL DEFAULT '',
        archived_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS strategies_user_idx ON strategies (user_id, created_at)`,

      `CREATE TABLE IF NOT EXISTS import_batches (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        account_id uuid REFERENCES trading_accounts(id) ON DELETE SET NULL,
        filename text NOT NULL,
        format text NOT NULL DEFAULT 'generic',
        kind text NOT NULL DEFAULT 'trades',
        row_count integer NOT NULL DEFAULT 0,
        trade_count integer NOT NULL DEFAULT 0,
        skipped_count integer NOT NULL DEFAULT 0,
        status text NOT NULL DEFAULT 'committed',
        mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
        issues jsonb NOT NULL DEFAULT '[]'::jsonb,
        original_preview jsonb NOT NULL DEFAULT '[]'::jsonb,
        committed_at timestamptz,
        reversed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS import_batches_user_idx ON import_batches (user_id, created_at)`,

      `CREATE TABLE IF NOT EXISTS trades (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        account_id uuid NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
        strategy_id uuid REFERENCES strategies(id) ON DELETE SET NULL,
        import_batch_id uuid,
        symbol text NOT NULL,
        asset_class text NOT NULL DEFAULT 'future',
        direction text NOT NULL,
        quantity double precision NOT NULL,
        entry_price double precision NOT NULL,
        exit_price double precision NOT NULL,
        entry_time timestamptz NOT NULL,
        exit_time timestamptz NOT NULL,
        stop_loss double precision,
        take_profit double precision,
        fees double precision NOT NULL DEFAULT 0,
        fx_rate double precision NOT NULL DEFAULT 1,
        gross_pnl double precision NOT NULL DEFAULT 0,
        net_pnl double precision NOT NULL DEFAULT 0,
        broker_pnl double precision,
        pnl_override double precision,
        points double precision NOT NULL DEFAULT 0,
        ticks double precision NOT NULL DEFAULT 0,
        risk_amount double precision,
        r_multiple double precision,
        session text,
        setup_quality integer,
        grade text,
        emotion text,
        mistakes jsonb NOT NULL DEFAULT '[]'::jsonb,
        tags jsonb NOT NULL DEFAULT '[]'::jsonb,
        lessons text NOT NULL DEFAULT '',
        notes text NOT NULL DEFAULT '',
        reviewed boolean NOT NULL DEFAULT false,
        dedupe_key text NOT NULL,
        source text NOT NULL DEFAULT 'manual',
        calculator_version text NOT NULL DEFAULT '2.0.0',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS trades_user_dedupe_unique ON trades (user_id, dedupe_key)`,
      `CREATE INDEX IF NOT EXISTS trades_user_exit_idx ON trades (user_id, exit_time)`,
      `CREATE INDEX IF NOT EXISTS trades_user_account_idx ON trades (user_id, account_id, exit_time)`,
      `CREATE INDEX IF NOT EXISTS trades_user_symbol_idx ON trades (user_id, symbol)`,
      `CREATE INDEX IF NOT EXISTS trades_user_strategy_idx ON trades (user_id, strategy_id)`,
      `CREATE INDEX IF NOT EXISTS trades_import_batch_idx ON trades (import_batch_id)`,

      `CREATE TABLE IF NOT EXISTS trade_images (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        trade_id uuid NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
        storage_key text NOT NULL,
        thumb_key text,
        caption text NOT NULL DEFAULT '',
        category text NOT NULL DEFAULT 'other',
        sort_order integer NOT NULL DEFAULT 0,
        byte_size double precision NOT NULL DEFAULT 0,
        content_type text NOT NULL DEFAULT 'image/webp',
        width integer,
        height integer,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS trade_images_user_trade_idx ON trade_images (user_id, trade_id, sort_order)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS trade_images_key_unique ON trade_images (storage_key)`,

      `CREATE TABLE IF NOT EXISTS reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        account_id uuid REFERENCES trading_accounts(id) ON DELETE SET NULL,
        date text NOT NULL,
        scope text NOT NULL DEFAULT 'daily',
        went_well text NOT NULL DEFAULT '',
        went_wrong text NOT NULL DEFAULT '',
        plan_adherence integer,
        emotional_state text NOT NULL DEFAULT '',
        best_setup text NOT NULL DEFAULT '',
        biggest_mistake text NOT NULL DEFAULT '',
        lessons text NOT NULL DEFAULT '',
        next_session text NOT NULL DEFAULT '',
        notes text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_scope_date_unique ON reviews (user_id, scope, date)`,
      `CREATE INDEX IF NOT EXISTS reviews_user_date_idx ON reviews (user_id, date)`,

      `CREATE TABLE IF NOT EXISTS notebook_entries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title text NOT NULL DEFAULT '',
        body text NOT NULL DEFAULT '',
        tags jsonb NOT NULL DEFAULT '[]'::jsonb,
        pinned boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS notebook_user_idx ON notebook_entries (user_id, updated_at)`,

      `CREATE TABLE IF NOT EXISTS audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
        actor_role text NOT NULL DEFAULT 'system',
        action text NOT NULL,
        target_type text NOT NULL DEFAULT '',
        target_id text NOT NULL DEFAULT '',
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        ip_address text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at)`,
      `CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON audit_logs (actor_id)`,

      `CREATE TABLE IF NOT EXISTS security_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        kind text NOT NULL,
        severity text NOT NULL DEFAULT 'info',
        detail text NOT NULL DEFAULT '',
        ip_address text NOT NULL DEFAULT '',
        user_agent text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS security_events_created_idx ON security_events (created_at)`,
      `CREATE INDEX IF NOT EXISTS security_events_kind_idx ON security_events (kind)`,

      `CREATE TABLE IF NOT EXISTS support_messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES users(id) ON DELETE SET NULL,
        name text NOT NULL DEFAULT '',
        email text NOT NULL,
        subject text NOT NULL DEFAULT '',
        message text NOT NULL,
        status text NOT NULL DEFAULT 'open',
        created_at timestamptz NOT NULL DEFAULT now(),
        resolved_at timestamptz
      )`,
      `CREATE INDEX IF NOT EXISTS support_messages_status_idx ON support_messages (status, created_at)`,

      `CREATE TABLE IF NOT EXISTS app_settings (
        key text PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,

      `CREATE TABLE IF NOT EXISTS rate_limits (
        key text PRIMARY KEY,
        count integer NOT NULL DEFAULT 0,
        window_start timestamptz NOT NULL DEFAULT now()
      )`,
    ],
  },
  {
    id: '0002_row_level_security',
    statements: rls,
  },
  {
    id: '0003_totp_mfa',
    statements: [
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret text`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled boolean NOT NULL DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_recovery_codes text[] NOT NULL DEFAULT '{}'`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_last_counter integer NOT NULL DEFAULT 0`,
    ],
  },
  {
    id: '0004_trial_reminder',
    statements: [
      `ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_reminder_sent_at timestamptz`,
    ],
  },
  {
    id: '0005_trade_cost_breakdown',
    statements: [
      `ALTER TABLE trades ADD COLUMN IF NOT EXISTS financing double precision NOT NULL DEFAULT 0`,
      `ALTER TABLE trades ADD COLUMN IF NOT EXISTS swap double precision NOT NULL DEFAULT 0`,
      `ALTER TABLE trades ADD COLUMN IF NOT EXISTS funding double precision NOT NULL DEFAULT 0`,
    ],
  },
  {
    id: '0006_support_replies_and_import_templates',
    statements: [
      `ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS admin_reply text NOT NULL DEFAULT ''`,
      `ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS replied_at timestamptz`,
      `ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS replied_by uuid REFERENCES users(id) ON DELETE SET NULL`,
      `CREATE TABLE IF NOT EXISTS import_mapping_templates (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name text NOT NULL,
        kind text NOT NULL DEFAULT 'trades',
        mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS import_mapping_templates_user_name_unique ON import_mapping_templates (user_id, name)`,
      `ALTER TABLE import_mapping_templates ENABLE ROW LEVEL SECURITY`,
      `CREATE POLICY import_mapping_templates_tenant ON import_mapping_templates USING (user_id = nullif(current_setting('app.user_id', true), '')::uuid)`,
    ],
  },
  {
    id: '0007_htt_app_grants',
    statements: [
      `DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'htt_app') THEN
          GRANT USAGE ON SCHEMA public TO htt_app;
          GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO htt_app;
          ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO htt_app;
        END IF;
      END $$`,
    ],
  },
  {
    id: '0008_restricted_runtime_role',
    statements: [
      `DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'htt_runtime') THEN
          CREATE ROLE htt_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'htt_app') THEN
          GRANT htt_app TO htt_runtime;
          GRANT USAGE ON SCHEMA public TO htt_app;
          GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO htt_app;
          GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO htt_app;
        END IF;
      END $$`,
    ],
  },
  {
    id: '0009_system_runtime_role',
    statements: [
      `DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'htt_system') THEN
          CREATE ROLE htt_system LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
        END IF;
        ALTER ROLE htt_system LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
        REVOKE CREATE ON SCHEMA public FROM htt_system;
        REVOKE ALL ON ALL TABLES IN SCHEMA public FROM htt_system;
        REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM htt_system;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM htt_system;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM htt_system;
        GRANT USAGE ON SCHEMA public TO htt_system;
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO htt_system;
        GRANT SELECT, INSERT, UPDATE ON users, sessions, auth_tokens, subscriptions, billing_events, app_settings TO htt_system;
        GRANT SELECT, UPDATE ON support_messages TO htt_system;
        GRANT SELECT, INSERT ON audit_logs, security_events TO htt_system;
        GRANT INSERT ON trading_accounts TO htt_system;
        GRANT SELECT ON trades, trade_images TO htt_system;
        IF to_regclass('public.htt_migrations') IS NOT NULL THEN
          GRANT SELECT ON htt_migrations TO htt_system;
        END IF;
        GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits TO htt_system;
      END $$`,
    ],
  },
];

export const MIGRATIONS_SQL = MIGRATIONS.map(
  (migration) =>
    `-- ${migration.id}\n` +
    migration.statements
      .map((statement) => `${statement.trim()};`)
      .join('\n\n')
).join('\n\n');
