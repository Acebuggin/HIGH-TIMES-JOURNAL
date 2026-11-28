import 'server-only';
import { and, count, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  appSettings,
  auditLogs,
  billingEvents,
  securityEvents,
  subscriptions,
  supportMessages,
  tradeImages,
  trades,
  users,
} from '@htt/db/schema';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';
import { audit } from '@/lib/audit';

export interface AdminOverview {
  totalUsers: number;
  verifiedUsers: number;
  activeSubscribers: number;
  trialing: number;
  pastDue: number;
  canceled: number;
  newLast30Days: number;
  mrrCents: number;
  arrCents: number;
  monthlyCount: number;
  annualCount: number;
  failedPayments: number;
  refunded: number;
  openSupport: number;
  storageBytes: number;
  tradeCount: number;
  screenshotCount: number;
  maintenanceMode: boolean;
}

/**
 * Business-level aggregates only. This deliberately never reads customer trade
 * content, notes, screenshots or strategies — administrative access is limited
 * to counts, billing state and account metadata.
 */
export async function adminOverview(): Promise<AdminOverview> {
  await db();
  const dbc = getDb();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [userCounts, subRows, newUsers, support, storage, tradeCount, imageCount, maintenance] =
    await Promise.all([
      dbc
        .select({
          total: sql<number>`count(*)::int`,
          verified: sql<number>`count(${users.emailVerifiedAt})::int`,
        })
        .from(users)
        .where(sql`${users.deletedAt} is null`),
      dbc
        .select({
          plan: subscriptions.plan,
          status: subscriptions.status,
          currentPeriodEnd: subscriptions.currentPeriodEnd,
          lastInvoiceStatus: subscriptions.lastInvoiceStatus,
        })
        .from(subscriptions),
      dbc.select({ total: count() }).from(users).where(gte(users.createdAt, since)),
      dbc
        .select({ total: count() })
        .from(supportMessages)
        .where(eq(supportMessages.status, 'open')),
      dbc
        .select({ bytes: sql<number>`coalesce(sum(${tradeImages.byteSize}), 0)::double precision` })
        .from(tradeImages),
      dbc.select({ total: count() }).from(trades),
      dbc.select({ total: count() }).from(tradeImages),
      getMaintenanceMode(),
    ]);

  const now = Date.now();
  let active = 0;
  let trialing = 0;
  let pastDue = 0;
  let canceled = 0;
  let monthlyCount = 0;
  let annualCount = 0;
  let mrrCents = 0;
  let failedPayments = 0;
  let refunded = 0;

  for (const row of subRows) {
    const periodValid = row.currentPeriodEnd ? new Date(row.currentPeriodEnd).getTime() > now : false;
    if (row.status === 'active' && periodValid) {
      active += 1;
      if (row.plan === 'annual') {
        annualCount += 1;
        mrrCents += Math.round(3500 / 12);
      } else {
        monthlyCount += 1;
        mrrCents += 500;
      }
    } else if (row.status === 'trialing') {
      trialing += 1;
    } else if (row.status === 'past_due') {
      pastDue += 1;
    }
    if (row.status === 'canceled' || row.lastInvoiceStatus === 'refunded') {
      if (row.status === 'canceled') canceled += 1;
      if (row.lastInvoiceStatus === 'refunded') refunded += 1;
    }
    if (row.lastInvoiceStatus === 'failed') failedPayments += 1;
  }

  return {
    totalUsers: userCounts[0]?.total ?? 0,
    verifiedUsers: userCounts[0]?.verified ?? 0,
    activeSubscribers: active,
    trialing,
    pastDue,
    canceled,
    newLast30Days: newUsers[0]?.total ?? 0,
    mrrCents,
    arrCents: mrrCents * 12,
    monthlyCount,
    annualCount,
    failedPayments,
    refunded,
    openSupport: support[0]?.total ?? 0,
    storageBytes: storage[0]?.bytes ?? 0,
    tradeCount: tradeCount[0]?.total ?? 0,
    screenshotCount: imageCount[0]?.total ?? 0,
    maintenanceMode: maintenance,
  };
}

export interface AdminCustomer {
  id: string;
  email: string;
  displayName: string;
  role: string;
  createdAt: string;
  emailVerified: boolean;
  suspended: boolean;
  plan: string | null;
  status: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export async function listCustomers(search?: string, limit = 100): Promise<AdminCustomer[]> {
  await db();
  const dbc = getDb();
  const rows = await dbc
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      createdAt: users.createdAt,
      emailVerifiedAt: users.emailVerifiedAt,
      suspendedAt: users.suspendedAt,
      plan: subscriptions.plan,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
    })
    .from(users)
    .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
    .where(
      search && search.trim()
        ? sql`(${users.email} ilike ${`%${search.trim()}%`} OR ${users.displayName} ilike ${`%${search.trim()}%`})`
        : sql`${users.deletedAt} is null`
    )
    .orderBy(desc(users.createdAt))
    .limit(Math.min(limit, 500));

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    emailVerified: Boolean(row.emailVerifiedAt),
    suspended: Boolean(row.suspendedAt),
    plan: row.plan,
    status: row.status,
    currentPeriodEnd: row.currentPeriodEnd ? row.currentPeriodEnd.toISOString() : null,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd ?? false,
  }));
}

export async function setSuspension(
  adminId: string,
  userId: string,
  suspended: boolean,
  reason: string
): Promise<void> {
  await db();
  await getDb()
    .update(users)
    .set({
      suspendedAt: suspended ? new Date() : null,
      suspendedReason: suspended ? reason.slice(0, 500) : null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
  await audit({
    actorId: adminId,
    actorRole: 'admin',
    action: suspended ? 'admin.suspend' : 'admin.restore',
    targetType: 'user',
    targetId: userId,
    metadata: { reason },
  });
}

export async function setFeatureFlag(
  adminId: string,
  userId: string,
  flag: string,
  value: boolean
): Promise<void> {
  await db();
  const rows = await getDb().select({ flags: users.featureFlags }).from(users).where(eq(users.id, userId)).limit(1);
  const flags = { ...(rows[0]?.flags ?? {}), [flag]: value };
  await getDb().update(users).set({ featureFlags: flags, updatedAt: new Date() }).where(eq(users.id, userId));
  await audit({
    actorId: adminId,
    actorRole: 'admin',
    action: 'admin.feature_flag',
    targetType: 'user',
    targetId: userId,
    metadata: { flag, value },
  });
}

export async function getMaintenanceMode(): Promise<boolean> {
  try {
    const rows = await getDb()
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, 'maintenance'))
      .limit(1);
    return Boolean((rows[0]?.value as { enabled?: boolean } | undefined)?.enabled);
  } catch {
    return false;
  }
}

export async function setMaintenanceMode(adminId: string, enabled: boolean): Promise<void> {
  await db();
  await getDb()
    .insert(appSettings)
    .values({ key: 'maintenance', value: { enabled, changedAt: new Date().toISOString() } })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: { enabled, changedAt: new Date().toISOString() }, updatedAt: new Date() },
    });
  await audit({
    actorId: adminId,
    actorRole: 'admin',
    action: 'admin.maintenance',
    metadata: { enabled },
  });
}

export async function listSecurityEvents(limit = 100) {
  await db();
  return getDb().select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(limit);
}

export async function listAuditLogs(limit = 100) {
  await db();
  return getDb().select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
}

export async function listBillingEvents(limit = 50) {
  await db();
  return getDb().select().from(billingEvents).orderBy(desc(billingEvents.createdAt)).limit(limit);
}

export async function systemHealth() {
  await db();
  const dbc = getDb();
  const started = Date.now();
  let databaseOk = true;
  try {
    await dbc.execute(sql`SELECT 1`);
  } catch {
    databaseOk = false;
  }
  const latencyMs = Date.now() - started;
  return {
    databaseOk,
    latencyMs,
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    nodeVersion: process.version,
    version: process.env.APP_VERSION ?? '2.0.0',
  };
}

export async function adminCustomerIdsWithRecentSignups(days = 7): Promise<string[]> {
  await db();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(and(gte(users.createdAt, since), inArray(users.role, ['customer', 'admin'])));
  return rows.map((row) => row.id);
}
