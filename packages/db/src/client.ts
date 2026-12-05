import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { PGlite } from '@electric-sql/pglite';
import { Pool } from 'pg';
import * as schema from './schema';
import { MIGRATIONS } from './migrations';

export type Database = NodePgDatabase<typeof schema>;

/**
 * One database handle per process.
 *
 * Production: DATABASE_URL=postgres://user:pass@host:5432/htt
 * Local dev / tests: no DATABASE_URL → PGlite (real PostgreSQL compiled to
 * WASM) persisted under .data/pg. Both speak the same SQL and run the same
 * migrations, so behaviour does not diverge between environments.
 */
const globalForDb = globalThis as unknown as {
  __httDb?: Database;
  __httSystemDb?: Database;
  __httPool?: Pool;
  __httSystemPool?: Pool;
  __httPglite?: PGlite;
  __httMigrated?: Promise<void>;
  __httSchemaReady?: boolean;
};

/**
 * Finds the workspace root so the embedded database and uploads land in one
 * place whether a script runs from the repo root or the web workspace.
 */
export function workspaceRoot(): string {
  let dir = process.cwd();
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(path.join(dir, 'package.json')) && existsSync(path.join(dir, 'apps'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.HTT_DATABASE_URL || undefined;
}

function systemDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_SYSTEM_URL ||
    process.env.HTT_DATABASE_SYSTEM_URL ||
    process.env.DATABASE_ADMIN_URL ||
    process.env.HTT_DATABASE_ADMIN_URL ||
    databaseUrl()
  );
}

export function isEmbeddedDatabase(): boolean {
  const url = databaseUrl();
  return !url || !/^postgres(ql)?:\/\//i.test(url);
}

function createDb(): Database {
  if (!isEmbeddedDatabase()) {
    const pool = new Pool({
      connectionString: databaseUrl(),
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: process.env.DATABASE_SSL === 'require' ? { rejectUnauthorized: false } : undefined,
    });
    globalForDb.__httPool = pool;
    return drizzlePg(pool, { schema });
  }

  const dataDir = process.env.PGLITE_DATA_DIR || path.join(workspaceRoot(), '.data/pg');
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  globalForDb.__httPglite = client;
  return drizzlePglite(client, { schema }) as unknown as Database;
}

export function getDb(): Database {
  if (!globalForDb.__httDb) globalForDb.__httDb = createDb();
  return globalForDb.__httDb;
}

function createSystemDb(): Database {
  const sysUrl = systemDatabaseUrl();
  if (sysUrl && /^postgres(ql)?:\/\//i.test(sysUrl) && sysUrl !== databaseUrl()) {
    const pool = new Pool({
      connectionString: sysUrl,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: process.env.DATABASE_SSL === 'require' ? { rejectUnauthorized: false } : undefined,
    });
    globalForDb.__httSystemPool = pool;
    return drizzlePg(pool, { schema });
  }
  return getDb();
}

/**
 * Returns a database handle for global, pre-auth, and system operations when
 * DATABASE_URL is a restricted non-owner role (e.g. htt_runtime) and
 * DATABASE_SYSTEM_URL or DATABASE_ADMIN_URL is configured. Falls back to getDb()
 * otherwise.
 */
export function getSystemDb(): Database {
  if (!globalForDb.__httSystemDb) globalForDb.__httSystemDb = createSystemDb();
  return globalForDb.__httSystemDb;
}

/** Applies every migration exactly once per process. */
export async function ensureSchema(db: Database = getSystemDb()): Promise<void> {
  if (globalForDb.__httSchemaReady) return;
  if (!globalForDb.__httMigrated) {
    globalForDb.__httMigrated = (async () => {
      const reg = await db.execute<{ tbl: string | null }>(
        sql`SELECT to_regclass('public.htt_migrations') AS tbl`
      );
      if (reg.rows[0]?.tbl) {
        const appliedRows = await db.execute<{ id: string }>(
          sql`SELECT id FROM htt_migrations`
        );
        const appliedIds = new Set(appliedRows.rows.map((r) => r.id));
        if (MIGRATIONS.every((m) => appliedIds.has(m.id))) {
          globalForDb.__httSchemaReady = true;
          return;
        }
      }

      await db.execute(sql`CREATE TABLE IF NOT EXISTS htt_migrations (
        id text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
      for (const migration of MIGRATIONS) {
        const applied = await db.execute<{ id: string }>(
          sql`SELECT id FROM htt_migrations WHERE id = ${migration.id}`
        );
        if (applied.rows.length > 0) continue;
        for (const statement of migration.statements) {
          if (!statement.trim()) continue;
          await db.execute(sql.raw(statement));
        }
        await db.execute(sql`INSERT INTO htt_migrations (id) VALUES (${migration.id})`);
      }
      globalForDb.__httSchemaReady = true;
    })().catch((err) => {
      globalForDb.__httMigrated = undefined;
      throw err;
    });
  }
  return globalForDb.__httMigrated;
}

/**
 * Runs a unit of work with the tenant identity set for the connection, so
 * row-level security policies apply when the app connects as a non-owner role.
 * Application queries additionally filter on user_id; neither layer alone is
 * trusted for tenant isolation.
 */
export async function withTenant<T>(
  userId: string,
  fn: (db: Database) => Promise<T>
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.user_id', ${userId}, true)`);
    return fn(tx as unknown as Database);
  });
}

export async function closeDb(): Promise<void> {
  await globalForDb.__httPool?.end();
  await globalForDb.__httSystemPool?.end();
  await globalForDb.__httPglite?.close();
  globalForDb.__httDb = undefined;
  globalForDb.__httSystemDb = undefined;
  globalForDb.__httPool = undefined;
  globalForDb.__httSystemPool = undefined;
  globalForDb.__httPglite = undefined;
  globalForDb.__httMigrated = undefined;
  globalForDb.__httSchemaReady = undefined;
}

export { schema };
export * from './schema';
