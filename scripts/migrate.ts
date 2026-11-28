/**
 * Applies the hand-written SQL migrations in packages/db/src/migrations.ts.
 *
 * Safe to run repeatedly: migrations are recorded in htt_migrations and only
 * unapplied ones execute. Works against PostgreSQL (DATABASE_URL) or the
 * embedded PGlite database used for local development.
 */

import { sql } from 'drizzle-orm';
import { closeDb, ensureSchema, getDb, isEmbeddedDatabase } from '@htt/db';

async function main() {
  const started = Date.now();
  await ensureSchema();
  const applied = await getDb().execute<{ id: string; applied_at: Date }>(
    sql`SELECT id, applied_at FROM htt_migrations ORDER BY id`
  );
  console.log(`Engine: ${isEmbeddedDatabase() ? 'PGlite (embedded)' : 'PostgreSQL'}`);
  console.log(`Schema ready in ${Date.now() - started} ms.`);
  for (const row of applied.rows) {
    console.log(`  ${row.id}  ${new Date(row.applied_at).toISOString()}`);
  }
  await closeDb();
}

main().catch(async (error) => {
  console.error('Migration failed:', error);
  await closeDb().catch(() => {});
  process.exit(1);
});
