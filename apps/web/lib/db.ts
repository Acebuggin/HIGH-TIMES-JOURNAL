export {
  closeDb,
  ensureSchema,
  getDb,
  getSystemDb,
  isEmbeddedDatabase,
  schema,
  withTenant,
  type Database,
} from '@htt/db';

import { ensureSchema, getSystemDb } from '@htt/db';

let ready: Promise<void> | null = null;

/** Lazily applies migrations on first request in development and tests. */
export function db(): Promise<void> {
  if (!ready) {
    // A failed first attempt (for example the database still starting) must not
    // poison every later request with the same rejected promise.
    ready = ensureSchema(getSystemDb()).catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

/** Lazily applies migrations using the privileged system connection. */
export function systemDb(): Promise<void> {
  return db();
}
