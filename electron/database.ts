import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database as SqlJsDatabase, type SqlJsStatic } from 'sql.js';
import { drizzle, type SQLJsDatabase } from 'drizzle-orm/sql-js';
import { schema } from './schema';
import { INSTRUMENTS, MISTAKES, DEFAULT_SETTINGS } from '../src/shared/instruments';

const DDL = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  firm TEXT NOT NULL DEFAULT '',
  external_account_id TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'personal',
  starting_balance REAL NOT NULL DEFAULT 0,
  profit_target REAL,
  max_loss REAL,
  daily_loss_limit REAL,
  consistency_pct REAL,
  status TEXT NOT NULL DEFAULT 'active',
  currency TEXT NOT NULL DEFAULT 'USD',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS instruments (
  symbol TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tick_size REAL NOT NULL,
  tick_value REAL NOT NULL,
  point_value REAL NOT NULL,
  default_fees REAL NOT NULL DEFAULT 0,
  sector TEXT NOT NULL DEFAULT '',
  is_custom INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS strategies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  entry_rules TEXT NOT NULL DEFAULT '',
  exit_rules TEXT NOT NULL DEFAULT '',
  risk_management TEXT NOT NULL DEFAULT '',
  confluences TEXT NOT NULL DEFAULT '',
  sessions TEXT NOT NULL DEFAULT '[]',
  instruments TEXT NOT NULL DEFAULT '[]',
  checklist TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  direction TEXT NOT NULL,
  quantity REAL NOT NULL,
  entry_price REAL NOT NULL,
  exit_price REAL NOT NULL,
  entry_time TEXT NOT NULL,
  exit_time TEXT NOT NULL,
  stop_loss REAL,
  take_profit REAL,
  fees REAL NOT NULL DEFAULT 0,
  gross_pnl REAL NOT NULL DEFAULT 0,
  net_pnl REAL NOT NULL DEFAULT 0,
  broker_pnl REAL,
  pnl_override REAL,
  points REAL NOT NULL DEFAULT 0,
  ticks REAL NOT NULL DEFAULT 0,
  risk_amount REAL,
  r_multiple REAL,
  strategy_id TEXT,
  session TEXT,
  setup_quality INTEGER,
  grade TEXT,
  emotion TEXT,
  mistakes TEXT NOT NULL DEFAULT '[]',
  lessons TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  reviewed INTEGER NOT NULL DEFAULT 0,
  dedupe_key TEXT NOT NULL,
  import_batch_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trade_images (
  id TEXT PRIMARY KEY,
  trade_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  thumb_filename TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  sort_order INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'daily',
  account_id TEXT,
  went_well TEXT NOT NULL DEFAULT '',
  went_wrong TEXT NOT NULL DEFAULT '',
  plan_adherence INTEGER,
  emotional_state TEXT NOT NULL DEFAULT '',
  best_setup TEXT NOT NULL DEFAULT '',
  biggest_mistake TEXT NOT NULL DEFAULT '',
  lessons TEXT NOT NULL DEFAULT '',
  next_session TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS import_batches (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '',
  account_id TEXT,
  imported_at TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  trade_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'imported',
  kind TEXT NOT NULL DEFAULT 'trades'
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mistake_categories (
  name TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trades_exit ON trades(exit_time);
CREATE INDEX IF NOT EXISTS idx_trades_account ON trades(account_id);
CREATE INDEX IF NOT EXISTS idx_trades_batch ON trades(import_batch_id);
CREATE INDEX IF NOT EXISTS idx_images_trade ON trade_images(trade_id);
CREATE INDEX IF NOT EXISTS idx_reviews_date ON reviews(date);
`;

let sqlStatic: SqlJsStatic | null = null;

export async function loadSql(wasmPath: string): Promise<SqlJsStatic> {
  if (!sqlStatic) {
    sqlStatic = await initSqlJs({ locateFile: () => wasmPath });
  }
  return sqlStatic;
}

export class JournalDatabase {
  readonly raw: SqlJsDatabase;
  readonly orm: SQLJsDatabase<typeof schema>;
  readonly file: string;

  constructor(raw: SqlJsDatabase, file: string) {
    this.raw = raw;
    this.file = file;
    this.raw.exec(DDL);
    this.migrate();
    this.orm = drizzle(raw);
  }

  private migrate(): void {
    const result = this.raw.exec('PRAGMA table_info(accounts)');
    const columns = (result[0]?.values ?? []).map((row) => String(row[1]));
    if (!columns.includes('external_account_id')) {
      this.raw.run("ALTER TABLE accounts ADD COLUMN external_account_id TEXT NOT NULL DEFAULT ''");
    }
  }

  static async open(file: string, wasmPath: string): Promise<JournalDatabase> {
    const SQL = await loadSql(wasmPath);
    const data = fs.existsSync(file) ? fs.readFileSync(file) : null;
    const raw = data && data.length > 0 ? new SQL.Database(data) : new SQL.Database();
    const db = new JournalDatabase(raw, file);
    db.seed();
    db.persist();
    return db;
  }

  persist(): void {
    const dir = path.dirname(this.file);
    fs.mkdirSync(dir, { recursive: true });
    const bytes = this.raw.export();
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(bytes));
    fs.renameSync(tmp, this.file);
  }

  close(): void {
    try {
      this.raw.close();
    } catch {
      /* already closed */
    }
  }

  integrityOk(): boolean {
    try {
      const result = this.raw.exec('PRAGMA integrity_check');
      const value = result?.[0]?.values?.[0]?.[0];
      return value === 'ok';
    } catch {
      return false;
    }
  }

  private seed(): void {
    const now = new Date().toISOString();

    const instrumentCount = Number(
      this.raw.exec('SELECT COUNT(*) FROM instruments')[0]?.values?.[0]?.[0] ?? 0
    );
    if (instrumentCount === 0) {
      const statement = this.raw.prepare(
        'INSERT INTO instruments (symbol, name, tick_size, tick_value, point_value, default_fees, sector, is_custom) VALUES (?,?,?,?,?,?,?,0)'
      );
      for (const instrument of INSTRUMENTS) {
        statement.run([
          instrument.symbol,
          instrument.name,
          instrument.tickSize,
          instrument.tickValue,
          instrument.pointValue,
          instrument.defaultFees,
          instrument.sector,
        ]);
      }
      statement.free();
    }

    const accountCount = Number(
      this.raw.exec('SELECT COUNT(*) FROM accounts')[0]?.values?.[0]?.[0] ?? 0
    );
    if (accountCount === 0) {
      this.raw.run(
        'INSERT INTO accounts (id, name, firm, type, starting_balance, status, currency, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        ['default-account', 'Main Account', '', 'personal', 0, 'active', 'USD', '', now]
      );
    }

    const settingsCount = Number(
      this.raw.exec('SELECT COUNT(*) FROM settings')[0]?.values?.[0]?.[0] ?? 0
    );
    if (settingsCount === 0) {
      const statement = this.raw.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        statement.run([key, JSON.stringify(value)]);
      }
      statement.free();
    }

    const mistakeCount = Number(
      this.raw.exec('SELECT COUNT(*) FROM mistake_categories')[0]?.values?.[0]?.[0] ?? 0
    );
    if (mistakeCount === 0) {
      const statement = this.raw.prepare('INSERT OR IGNORE INTO mistake_categories (name, created_at) VALUES (?, ?)');
      for (const mistake of MISTAKES) statement.run([mistake, now]);
      statement.free();
    }
  }
}
