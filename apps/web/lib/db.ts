export {
  closeDb,
  ensureSchema,
  getDb,
  isEmbeddedDatabase,
  schema,
  withTenant,
  type Database,
} from '@htt/db';

import { ensureSchema } from '@htt/db';

let ready: Promise<void> | null = null;

/** Lazily applies migrations on first request in development and tests. */
export function db(): Promise<void> {
  if (!ready) ready = ensureSchema();
  return ready;
}
