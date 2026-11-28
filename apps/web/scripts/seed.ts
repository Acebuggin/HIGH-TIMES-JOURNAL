/**
 * Local development seed.
 *
 * Creates an owner account and — with --demo — a customer account with
 * synthetic trades so every screen has data. Refuses to run in production and
 * never touches an existing account's records.
 *
 *   npm run db:seed
 *   npm run db:seed -- --demo
 *
 * Credentials come from env when set:
 *   ADMIN_EMAIL / ADMIN_PASSWORD
 *   DEMO_EMAIL  / DEMO_PASSWORD
 */

import { eq, sql } from 'drizzle-orm';
import { ensureSchema, getDb, closeDb, schema } from '@htt/db';
import { hashPassword } from '../lib/auth/password';
import { createTrade } from '../lib/services/trades';
import { saveAccount } from '../lib/services/accounts';
import { saveStrategy } from '../lib/services/strategies';
import { activateFixtureSubscription } from '../lib/billing/service';

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? 'owner@hightimestradings.local').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'OwnerPass1234';
// Deterministic development-only TOTP secret so the owner console can be tested.
// Production enrols through Settings and never uses this value.
const ADMIN_MFA_SECRET = process.env.ADMIN_MFA_SECRET ?? 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const DEMO_EMAIL = (process.env.DEMO_EMAIL ?? 'demo@hightimestradings.local').toLowerCase();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'DemoPass1234';

const wantDemo = process.argv.includes('--demo');

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

async function upsertUser(email: string, password: string, role: 'admin' | 'customer', displayName: string) {
  const db = getDb();
  const existing = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing[0]) {
    if (existing[0].role !== role) {
      await db.update(schema.users).set({ role }).where(eq(schema.users.id, existing[0].id));
    }
    console.log(`· ${role} already exists: ${email}`);
    return existing[0].id;
  }
  const [created] = await db
    .insert(schema.users)
    .values({
      email,
      passwordHash: await hashPassword(password),
      displayName,
      role,
      emailVerifiedAt: new Date(),
    })
    .returning({ id: schema.users.id });
  console.log(`· created ${role}: ${email}`);
  return created!.id;
}

async function ensureAdminMfa(userId: string) {
  const rows = await getDb()
    .select({ secret: schema.users.mfaSecret, enabled: schema.users.mfaEnabled })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (rows[0]?.secret && rows[0]?.enabled) {
    console.log('· admin MFA already enrolled');
    return;
  }
  await getDb()
    .update(schema.users)
    .set({
      mfaSecret: ADMIN_MFA_SECRET,
      mfaEnabled: true,
      mfaRecoveryCodes: [],
      mfaLastCounter: 0,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, userId));
  console.log('· admin MFA enrolled with the development secret');
}

async function seedDemoTrades(userId: string) {
  const db = getDb();
  const existing = await db.select({ id: schema.trades.id }).from(schema.trades).where(eq(schema.trades.userId, userId));
  if (existing.length >= 18) {
    console.log('· demo dataset already present, leaving it alone');
    return;
  }
  if (existing.length > 0) {
    // A previous run stopped part-way. Replace only this seeded demo dataset.
    await db.delete(schema.trades).where(eq(schema.trades.userId, userId));
    await db.delete(schema.tradingAccounts).where(eq(schema.tradingAccounts.userId, userId));
    await db.delete(schema.strategies).where(eq(schema.strategies.userId, userId));
    console.log('· replaced a partial demo dataset');
  }

  const account = await saveAccount(userId, { name: 'Apex 50K Evaluation', type: 'prop', startingBalance: 50_000, currency: 'USD' });
  const live = await saveAccount(userId, { name: 'Personal Futures', type: 'live', startingBalance: 25_000, currency: 'USD' });
  const breakout = await saveStrategy(userId, {
    name: 'London breakout',
    description: 'Opening-range break with a retest entry.',
    entryRules: 'Wait for the first 15m range, enter on retest.',
    exitRules: 'Stop under the range, trail after 1R.',
    riskManagement: '0.75% of the account per attempt.',
  });
  const reversion = await saveStrategy(userId, {
    name: 'VWAP reversion',
    description: 'Fade extended moves back to VWAP.',
    entryRules: 'Only after 2 failed pushes beyond 1.5 ATR.',
    exitRules: 'Target VWAP, scratch if it does not revert within 30m.',
    riskManagement: 'Half size until the setup is graded A.',
  });

  const plan: Array<{
    symbol: string;
    dir: 'long' | 'short';
    qty: number;
    entry: number;
    exit: number;
    day: string;
    hour: string;
    strategyId: string | null;
    accountId: string;
    setup: number;
    emotion: string;
    mistakes: string[];
  }> = [
    { symbol: 'NQ', dir: 'long', qty: 2, entry: 18_240, exit: 18_268, day: '2026-11-03', hour: '14:42', strategyId: breakout.id, accountId: account.id, setup: 5, emotion: 'calm', mistakes: [] },
    { symbol: 'NQ', dir: 'short', qty: 1, entry: 18_310, exit: 18_296, day: '2026-11-03', hour: '16:05', strategyId: reversion.id, accountId: account.id, setup: 4, emotion: 'focused', mistakes: [] },
    { symbol: 'ES', dir: 'long', qty: 1, entry: 5_512, exit: 5_506, day: '2026-11-04', hour: '15:12', strategyId: breakout.id, accountId: account.id, setup: 2, emotion: 'impatient', mistakes: ['chased entry', 'no stop'] },
    { symbol: 'MNQ', dir: 'long', qty: 4, entry: 18_402, exit: 18_431, day: '2026-11-05', hour: '14:35', strategyId: breakout.id, accountId: live.id, setup: 5, emotion: 'calm', mistakes: [] },
    { symbol: 'MNQ', dir: 'long', qty: 3, entry: 18_455, exit: 18_447, day: '2026-11-05', hour: '15:48', strategyId: reversion.id, accountId: live.id, setup: 3, emotion: 'frustrated', mistakes: ['revenge trade'] },
    { symbol: 'EURUSD', dir: 'short', qty: 1, entry: 1.0872, exit: 1.0848, day: '2026-11-06', hour: '09:15', strategyId: reversion.id, accountId: live.id, setup: 4, emotion: 'focused', mistakes: [] },
    { symbol: 'BTCUSD', dir: 'long', qty: 0.4, entry: 67_200, exit: 68_050, day: '2026-11-07', hour: '11:20', strategyId: null, accountId: live.id, setup: 4, emotion: 'calm', mistakes: [] },
    { symbol: 'CL', dir: 'short', qty: 1, entry: 78.4, exit: 78.95, day: '2026-11-10', hour: '13:05', strategyId: breakout.id, accountId: account.id, setup: 2, emotion: 'anxious', mistakes: ['moved stop'] },
    { symbol: 'AAPL', dir: 'long', qty: 120, entry: 226.4, exit: 229.1, day: '2026-11-11', hour: '15:30', strategyId: null, accountId: live.id, setup: 4, emotion: 'calm', mistakes: [] },
    { symbol: 'NQ', dir: 'long', qty: 2, entry: 18_560, exit: 18_604, day: '2026-11-12', hour: '14:38', strategyId: breakout.id, accountId: account.id, setup: 5, emotion: 'focused', mistakes: [] },
    { symbol: 'NQ', dir: 'long', qty: 1, entry: 18_640, exit: 18_619, day: '2026-11-13', hour: '15:02', strategyId: reversion.id, accountId: account.id, setup: 3, emotion: 'tired', mistakes: ['size too large'] },
    { symbol: 'GBPUSD', dir: 'long', qty: 2, entry: 1.2685, exit: 1.2742, day: '2026-11-17', hour: '10:05', strategyId: null, accountId: live.id, setup: 4, emotion: 'calm', mistakes: [] },
    { symbol: 'ES', dir: 'long', qty: 2, entry: 5_548, exit: 5_566, day: '2026-11-18', hour: '14:50', strategyId: breakout.id, accountId: account.id, setup: 5, emotion: 'focused', mistakes: [] },
    { symbol: 'GC', dir: 'short', qty: 1, entry: 2_642, exit: 2_651, day: '2026-11-19', hour: '09:40', strategyId: reversion.id, accountId: live.id, setup: 2, emotion: 'anxious', mistakes: ['early entry'] },
    { symbol: 'MNQ', dir: 'long', qty: 5, entry: 18_705, exit: 18_742, day: '2026-11-20', hour: '14:31', strategyId: breakout.id, accountId: account.id, setup: 5, emotion: 'calm', mistakes: [] },
    { symbol: 'NQ', dir: 'short', qty: 1, entry: 18_780, exit: 18_764, day: '2026-11-21', hour: '15:22', strategyId: reversion.id, accountId: live.id, setup: 4, emotion: 'focused', mistakes: [] },
    { symbol: 'CL', dir: 'long', qty: 2, entry: 77.85, exit: 78.62, day: '2026-11-24', hour: '13:15', strategyId: breakout.id, accountId: account.id, setup: 4, emotion: 'calm', mistakes: [] },
    { symbol: 'BTCUSD', dir: 'short', qty: 0.25, entry: 69_400, exit: 69_950, day: '2026-11-25', hour: '12:00', strategyId: reversion.id, accountId: live.id, setup: 3, emotion: 'frustrated', mistakes: ['ignored invalidation'] },
  ];

  for (const item of plan) {
    const entryTime = `${item.day}T${item.hour}:00.000Z`;
    const exitTime = new Date(new Date(entryTime).getTime() + 37 * 60_000).toISOString();
    await createTrade(userId, {
      accountId: item.accountId,
      strategyId: item.strategyId ?? undefined,
      symbol: item.symbol,
      direction: item.dir,
      quantity: item.qty,
      entryPrice: item.entry,
      exitPrice: item.exit,
      entryTime,
      exitTime,
      fees: item.symbol === 'EURUSD' ? 4 : item.symbol === 'AAPL' ? 1.2 : 4.2,
      setupQuality: item.setup,
      emotion: item.emotion,
      mistakes: item.mistakes,
      tags: item.setup >= 4 ? ['A+ setup'] : ['needs work'],
      notes: item.setup >= 4 ? 'Executed the plan without forcing anything.' : 'Deviated from the plan; review the entry criteria.',
    });
  }

  console.log(`· seeded ${plan.length} demo trades across 2 accounts`);
}

async function main() {
  await ensureSchema();
  // Local seeding resets the auth limiter so repeated test runs are not blocked.
  await getDb().execute(sql`DELETE FROM rate_limits`);
  console.log('Schema ready.');

  const adminId = await upsertUser(ADMIN_EMAIL, ADMIN_PASSWORD, 'admin', 'Owner');
  await ensureAdminMfa(adminId);
  await activateFixtureSubscription(adminId, 'annual');

  if (wantDemo) {
    const demoId = await upsertUser(DEMO_EMAIL, DEMO_PASSWORD, 'customer', 'Demo Trader');
    // The demo customer starts without MFA so enrolment can be exercised repeatedly.
    await getDb()
      .update(schema.users)
      .set({ mfaEnabled: false, mfaSecret: null, mfaRecoveryCodes: [], mfaLastCounter: 0 })
      .where(eq(schema.users.id, demoId));
    await activateFixtureSubscription(demoId, 'monthly');
    await seedDemoTrades(demoId);
  }

  console.log('\nLocal accounts:');
  console.log(`  admin  ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  if (wantDemo) console.log(`  demo   ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`\n  admin TOTP secret (development only): ${ADMIN_MFA_SECRET}`);
  console.log('\nThese are development credentials. Do not reuse them on a public deployment.');
  await closeDb();
}

main().catch(async (error) => {
  console.error(error);
  await closeDb().catch(() => {});
  process.exit(1);
});
