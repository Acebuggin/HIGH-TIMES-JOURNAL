import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '@htt/db/schema';

const shouldRun = Boolean(
  process.env.DATABASE_URL &&
    /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL) &&
    process.env.HTT_RUN_PG_RLS === '1'
);

type DbModule = typeof import('@htt/db');
type AdminDb = ReturnType<typeof drizzle<typeof schema>>;

describe.runIf(shouldRun)('PostgreSQL 16 restricted-role RLS enforcement (htt_runtime)', () => {
  let dbModule: DbModule;
  let adminPool: Pool | null = null;
  let adminDb: AdminDb;

  const userA = randomUUID();
  const userB = randomUUID();

  const idsA = {
    account: randomUUID(),
    strategy: randomUUID(),
    trade: randomUUID(),
    review: randomUUID(),
    note: randomUUID(),
    image: randomUUID(),
    importBatch: randomUUID(),
    template: randomUUID(),
    instrument: randomUUID(),
  };

  const idsB = {
    account: randomUUID(),
    strategy: randomUUID(),
    trade: randomUUID(),
    review: randomUUID(),
    note: randomUUID(),
    image: randomUUID(),
    importBatch: randomUUID(),
    template: randomUUID(),
    instrument: randomUUID(),
  };

  beforeAll(async () => {
    dbModule = await import('@htt/db');

    const adminUrl = process.env.DATABASE_ADMIN_URL || process.env.HTT_DATABASE_ADMIN_URL;
    if (adminUrl && /^postgres(ql)?:\/\//i.test(adminUrl)) {
      adminPool = new Pool({ connectionString: adminUrl, max: 4 });
      adminDb = drizzle(adminPool, { schema });
    } else {
      const maybeGetSystemDb = (dbModule as { getSystemDb?: () => AdminDb }).getSystemDb;
      if (typeof maybeGetSystemDb === 'function') {
        adminDb = maybeGetSystemDb();
      } else {
        adminPool = new Pool({ connectionString: process.env.DATABASE_URL!, max: 4 });
        adminDb = drizzle(adminPool, { schema });
      }
    }

    await dbModule.ensureSchema(adminDb as unknown as Parameters<DbModule['ensureSchema']>[0]);

    // Seed two synthetic tenants via admin connection
    await adminDb.insert(schema.users).values([
      {
        id: userA,
        email: `rls-a-${userA.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      },
      {
        id: userB,
        email: `rls-b-${userB.slice(0, 8)}@example.test`,
        passwordHash: 'scrypt$16384$8$1$AA$AA',
      },
    ]);

    await adminDb.insert(schema.tradingAccounts).values([
      { id: idsA.account, userId: userA, name: 'RLS Account A' },
      { id: idsB.account, userId: userB, name: 'RLS Account B' },
    ]);

    await adminDb.insert(schema.strategies).values([
      { id: idsA.strategy, userId: userA, name: 'RLS Strategy A' },
      { id: idsB.strategy, userId: userB, name: 'RLS Strategy B' },
    ]);

    await adminDb.insert(schema.trades).values([
      {
        id: idsA.trade,
        userId: userA,
        accountId: idsA.account,
        strategyId: idsA.strategy,
        symbol: 'NQ',
        direction: 'long',
        quantity: 1,
        entryPrice: 18500,
        exitPrice: 18520,
        entryTime: new Date('2026-04-01T14:00:00.000Z'),
        exitTime: new Date('2026-04-01T14:30:00.000Z'),
        netPnl: 395.8,
        notes: 'tenant-a-secret',
        dedupeKey: `rls-a-${idsA.trade}`,
      },
      {
        id: idsB.trade,
        userId: userB,
        accountId: idsB.account,
        strategyId: idsB.strategy,
        symbol: 'ES',
        direction: 'short',
        quantity: 2,
        entryPrice: 5200,
        exitPrice: 5190,
        entryTime: new Date('2026-04-01T15:00:00.000Z'),
        exitTime: new Date('2026-04-01T15:30:00.000Z'),
        netPnl: 991.6,
        notes: 'tenant-b-secret',
        dedupeKey: `rls-b-${idsB.trade}`,
      },
    ]);

    await adminDb.insert(schema.reviews).values([
      { id: idsA.review, userId: userA, accountId: idsA.account, date: '2026-04-01', scope: 'daily', notes: 'review-a' },
      { id: idsB.review, userId: userB, accountId: idsB.account, date: '2026-04-01', scope: 'daily', notes: 'review-b' },
    ]);

    await adminDb.insert(schema.notebookEntries).values([
      { id: idsA.note, userId: userA, title: 'Note A', body: 'Body A' },
      { id: idsB.note, userId: userB, title: 'Note B', body: 'Body B' },
    ]);

    await adminDb.insert(schema.tradeImages).values([
      {
        id: idsA.image,
        userId: userA,
        tradeId: idsA.trade,
        storageKey: `${userA}/${idsA.image}.png`,
        thumbKey: `${userA}/${idsA.image}-thumb.png`,
        caption: 'Chart A',
      },
      {
        id: idsB.image,
        userId: userB,
        tradeId: idsB.trade,
        storageKey: `${userB}/${idsB.image}.png`,
        thumbKey: `${userB}/${idsB.image}-thumb.png`,
        caption: 'Chart B',
      },
    ]);

    await adminDb.insert(schema.importBatches).values([
      { id: idsA.importBatch, userId: userA, accountId: idsA.account, filename: 'a.csv' },
      { id: idsB.importBatch, userId: userB, accountId: idsB.account, filename: 'b.csv' },
    ]);

    await adminDb.insert(schema.importMappingTemplates).values([
      { id: idsA.template, userId: userA, name: 'Template A', mapping: { symbol: 'Symbol' } },
      { id: idsB.template, userId: userB, name: 'Template B', mapping: { symbol: 'Ticker' } },
    ]);

    await adminDb.insert(schema.instruments).values([
      { id: idsA.instrument, userId: userA, symbol: `CUSTA_${userA.slice(0, 6)}`, name: 'Custom A' },
      { id: idsB.instrument, userId: userB, symbol: `CUSTB_${userB.slice(0, 6)}`, name: 'Custom B' },
    ]);
  });

  afterAll(async () => {
    if (adminDb) {
      await adminDb.execute(sql`DELETE FROM users WHERE id IN (${userA}, ${userB})`).catch(() => {});
    }
    await adminPool?.end().catch(() => {});
    await dbModule?.closeDb().catch(() => {});
  });

  it('connects as restricted htt_runtime role without superuser or bypassrls', async () => {
    const db = dbModule.getDb();
    const res = await db.execute<{
      current_user: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(sql`
      SELECT current_user, r.rolsuper, r.rolbypassrls
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);

    expect(res.rows[0]?.current_user).toBe('htt_runtime');
    expect(res.rows[0]?.rolsuper).toBe(false);
    expect(res.rows[0]?.rolbypassrls).toBe(false);
  });

  it('prevents Customer A from reading, updating, or deleting Customer B records across all 9 tenant tables', async () => {
    const checks = [
      { table: 'trades', bId: idsB.trade, updateCol: 'notes' },
      { table: 'trading_accounts', bId: idsB.account, updateCol: 'notes' },
      { table: 'strategies', bId: idsB.strategy, updateCol: 'notes' },
      { table: 'reviews', bId: idsB.review, updateCol: 'notes' },
      { table: 'notebook_entries', bId: idsB.note, updateCol: 'body' },
      { table: 'trade_images', bId: idsB.image, updateCol: 'caption' },
      { table: 'import_batches', bId: idsB.importBatch, updateCol: 'filename' },
      { table: 'import_mapping_templates', bId: idsB.template, updateCol: 'name' },
      { table: 'instruments', bId: idsB.instrument, updateCol: 'notes' },
    ] as const;

    await dbModule.withTenant(userA, async (tx) => {
      for (const { table, bId, updateCol } of checks) {
        const readRes = await tx.execute<{ id: string }>(
          sql.raw(`SELECT id FROM ${table} WHERE id = '${bId}'`)
        );
        expect(readRes.rows, `${table} SELECT`).toHaveLength(0);

        const updateRes = await tx.execute<{ id: string }>(
          sql.raw(`UPDATE ${table} SET ${updateCol} = 'hijacked' WHERE id = '${bId}' RETURNING id`)
        );
        expect(updateRes.rows, `${table} UPDATE`).toHaveLength(0);

        const deleteRes = await tx.execute<{ id: string }>(
          sql.raw(`DELETE FROM ${table} WHERE id = '${bId}' RETURNING id`)
        );
        expect(deleteRes.rows, `${table} DELETE`).toHaveLength(0);
      }
    });

    // Confirm all Customer B records remain intact
    await dbModule.withTenant(userB, async (tx) => {
      for (const { table, bId } of checks) {
        const verifyRes = await tx.execute<{ id: string }>(
          sql.raw(`SELECT id FROM ${table} WHERE id = '${bId}'`)
        );
        expect(verifyRes.rows, `${table} still intact for B`).toHaveLength(1);
      }
    });
  });

  it('filters unfiltered SELECT * FROM trades inside withTenant(userA) to only A rows', async () => {
    const rows = await dbModule.withTenant(userA, async (tx) => {
      const res = await tx.execute<{ id: string; user_id: string }>(sql`SELECT * FROM trades`);
      return res.rows;
    });

    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.some((r) => r.id === idsA.trade)).toBe(true);
    expect(rows.every((r) => r.user_id === userA)).toBe(true);
    expect(rows.some((r) => r.id === idsB.trade)).toBe(false);
  });

  it('returns 0 rows on SELECT without withTenant and throws RLS error on INSERT without withTenant', async () => {
    const db = dbModule.getDb();

    const selectRes = await db.execute<{ id: string }>(
      sql`SELECT * FROM trades WHERE id IN (${idsA.trade}, ${idsB.trade})`
    );
    expect(selectRes.rows).toHaveLength(0);

    let rlsErrorText = '';
    try {
      await db.insert(schema.notebookEntries).values({
        userId: userA,
        title: 'Unscoped insert',
        body: 'Should be rejected by RLS',
      });
    } catch (error) {
      const err = error as { message?: string; code?: string; cause?: { message?: string; code?: string } };
      rlsErrorText = `${err.message ?? ''} ${err.code ?? ''} ${err.cause?.message ?? ''} ${err.cause?.code ?? ''}`;
    }
    expect(rlsErrorText).toMatch(/row-level security policy|42501/i);
  });

  it('does not leak app.user_id across sequential or concurrent Promise.all pooled requests', async () => {
    const db = dbModule.getDb();

    // Sequential switch
    const aRows = await dbModule.withTenant(userA, async (tx) => {
      const res = await tx.execute<{ id: string }>(sql`SELECT id FROM trades`);
      return res.rows.map((r) => r.id);
    });
    expect(aRows).toEqual([idsA.trade]);

    const bRows = await dbModule.withTenant(userB, async (tx) => {
      const res = await tx.execute<{ id: string }>(sql`SELECT id FROM trades`);
      return res.rows.map((r) => r.id);
    });
    expect(bRows).toEqual([idsB.trade]);

    // After transaction ends, pooled connection must have cleared app.user_id (set_config(..., true) is local)
    const cleared = await db.execute<{ setting: string | null; count: number }>(sql`
      SELECT current_setting('app.user_id', true) AS setting,
             (SELECT count(*)::int FROM trades) AS count
    `);
    expect(cleared.rows[0]?.setting || '').toBe('');
    expect(cleared.rows[0]?.count).toBe(0);

    // Concurrent Promise.all interleaving across tenants
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => {
        const expectedUser = i % 2 === 0 ? userA : userB;
        const expectedTrade = i % 2 === 0 ? idsA.trade : idsB.trade;
        return dbModule.withTenant(expectedUser, async (tx) => {
          const res = await tx.execute<{ id: string; user_id: string; setting: string }>(sql`
            SELECT id, user_id, current_setting('app.user_id', true) AS setting
            FROM trades
          `);
          return { expectedUser, expectedTrade, rows: res.rows };
        });
      })
    );

    for (const item of results) {
      expect(item.rows).toHaveLength(1);
      expect(item.rows[0]?.id).toBe(item.expectedTrade);
      expect(item.rows[0]?.user_id).toBe(item.expectedUser);
      expect(item.rows[0]?.setting).toBe(item.expectedUser);
    }
  });

  it('enforces htt_runtime non-superuser/non-DDL/non-destructive privileges', async () => {
    const db = dbModule.getDb();
    const roleRes = await db.execute<{
      current_user: string;
      rolsuper: boolean;
      rolcreatedb: boolean;
      rolcreaterole: boolean;
      rolbypassrls: boolean;
    }>(sql`
      SELECT current_user, r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolbypassrls
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);

    expect(roleRes.rows[0]?.current_user).toBe('htt_runtime');
    expect(roleRes.rows[0]?.rolsuper).toBe(false);
    expect(roleRes.rows[0]?.rolcreatedb).toBe(false);
    expect(roleRes.rows[0]?.rolcreaterole).toBe(false);
    expect(roleRes.rows[0]?.rolbypassrls).toBe(false);

    const expect42501 = async (fn: () => Promise<unknown>, label: string) => {
      let code = '';
      let msg = '';
      try {
        await fn();
      } catch (error) {
        const err = error as { message?: string; code?: string; cause?: { message?: string; code?: string } };
        code = err.code ?? err.cause?.code ?? '';
        msg = `${err.message ?? ''} ${code} ${err.cause?.message ?? ''}`;
      }
      expect(code === '42501' || /42501|permission denied|must be owner/i.test(msg), `${label}: ${msg}`).toBe(true);
    };

    await expect42501(
      () => db.execute(sql`CREATE TABLE public.htt_runtime_should_fail (id int)`),
      'htt_runtime CREATE TABLE in public'
    );
    await expect42501(() => db.execute(sql`DROP TABLE public.trades`), 'htt_runtime DROP trades');
    await expect42501(() => db.execute(sql`TRUNCATE TABLE public.trades`), 'htt_runtime TRUNCATE trades');
  });

  it('enforces least-privilege permissions on htt_system role', async () => {
    const systemUrl = (() => {
      if (process.env.DATABASE_SYSTEM_URL) return process.env.DATABASE_SYSTEM_URL;
      if (process.env.HTT_DATABASE_SYSTEM_URL) return process.env.HTT_DATABASE_SYSTEM_URL;
      const base = new URL(process.env.DATABASE_URL || process.env.DATABASE_ADMIN_URL!);
      base.username = 'htt_system';
      if (process.env.HTT_SYSTEM_PASSWORD) {
        base.password = process.env.HTT_SYSTEM_PASSWORD;
      }
      return base.toString();
    })();

    const sysPool = new Pool({ connectionString: systemUrl, max: 2 });
    const sysDb = drizzle(sysPool, { schema });

    try {
      const roleRes = await sysDb.execute<{
        current_user: string;
        rolsuper: boolean;
        rolcreatedb: boolean;
        rolcreaterole: boolean;
        rolbypassrls: boolean;
      }>(sql`
        SELECT current_user, r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolbypassrls
        FROM pg_roles r
        WHERE r.rolname = current_user
      `);

      expect(roleRes.rows[0]?.current_user).toBe('htt_system');
      expect(roleRes.rows[0]?.rolsuper).toBe(false);
      expect(roleRes.rows[0]?.rolcreatedb).toBe(false);
      expect(roleRes.rows[0]?.rolcreaterole).toBe(false);
      expect(roleRes.rows[0]?.rolbypassrls).toBe(true);

      const schemaOwnerRes = await sysDb.execute<{ owner: string }>(sql`
        SELECT pg_get_userbyid(nspowner) AS owner
        FROM pg_namespace
        WHERE nspname = 'public'
      `);
      expect(schemaOwnerRes.rows[0]?.owner).not.toBe('htt_system');

      const tableOwnerRes = await sysDb.execute<{ tablename: string; tableowner: string }>(sql`
        SELECT tablename, tableowner
        FROM pg_tables
        WHERE schemaname = 'public' AND tablename IN ('users', 'trades')
      `);
      for (const row of tableOwnerRes.rows) {
        expect(row.tableowner, `${row.tablename} owner`).not.toBe('htt_system');
      }

      const expect42501 = async (fn: () => Promise<unknown>, label: string) => {
        let code = '';
        let msg = '';
        try {
          await fn();
        } catch (error) {
          const err = error as { message?: string; code?: string; cause?: { message?: string; code?: string } };
          code = err.code ?? err.cause?.code ?? '';
          msg = `${err.message ?? ''} ${code} ${err.cause?.message ?? ''}`;
        }
        expect(code === '42501' || /42501|permission denied|must be owner/i.test(msg), `${label}: ${msg}`).toBe(true);
      };

      await expect42501(
        () => sysDb.execute(sql`CREATE TABLE public.htt_system_should_fail (id int)`),
        'htt_system CREATE TABLE in public'
      );

      const forbiddenTables = [
        'notebook_entries',
        'strategies',
        'instruments',
        'import_batches',
        'reviews',
        'import_mapping_templates',
      ] as const;

      for (const table of forbiddenTables) {
        await expect42501(
          () => sysDb.execute(sql.raw(`SELECT 1 FROM ${table} LIMIT 1`)),
          `htt_system SELECT ${table}`
        );
        await expect42501(
          () => sysDb.execute(sql.raw(`INSERT INTO ${table} DEFAULT VALUES`)),
          `htt_system INSERT ${table}`
        );
        await expect42501(
          () => sysDb.execute(sql.raw(`DELETE FROM ${table} WHERE false`)),
          `htt_system DELETE ${table}`
        );
      }

      await expect42501(
        () => sysDb.execute(sql`DELETE FROM users WHERE id = ${userA}`),
        'htt_system DELETE users'
      );
      await expect42501(
        () => sysDb.execute(sql`DELETE FROM trades WHERE id = ${idsA.trade}`),
        'htt_system DELETE trades'
      );

      const usersSel = await sysDb.execute<{ id: string }>(sql`SELECT id FROM users WHERE id = ${userA}`);
      expect(usersSel.rows).toHaveLength(1);
      const sessionsSel = await sysDb.execute<{ id: string }>(sql`SELECT id FROM sessions LIMIT 1`);
      expect(Array.isArray(sessionsSel.rows)).toBe(true);
      const subsSel = await sysDb.execute<{ id: string }>(sql`SELECT id FROM subscriptions LIMIT 1`);
      expect(Array.isArray(subsSel.rows)).toBe(true);
      const migSel = await sysDb.execute<{ id: string }>(sql`SELECT id FROM htt_migrations LIMIT 1`);
      expect(migSel.rows.length).toBeGreaterThanOrEqual(1);

      const rlKey = `sys-role-test-${randomUUID()}`;
      await sysDb.execute(
        sql`INSERT INTO rate_limits (key, count, reset_at) VALUES (${rlKey}, 1, ${Date.now() + 60_000})`
      );
      const rlDel = await sysDb.execute<{ key: string }>(
        sql`DELETE FROM rate_limits WHERE key = ${rlKey} RETURNING key`
      );
      expect(rlDel.rows).toHaveLength(1);
    } finally {
      await sysPool.end().catch(() => {});
    }
  });
});
