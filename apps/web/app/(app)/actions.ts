'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import {
  accountSchema,
  noteSchema,
  strategySchema,
  tradeSchema,
  reviewSchema,
} from '@htt/validation';
import {
  importBatches,
  notebookEntries,
  reviews,
  sessions,
  tradeImages,
  trades,
  users,
} from '@htt/db/schema';
import { getSessionUser, type SessionUser } from '@/lib/auth/session';
import { requireWriteAccess } from '@/lib/entitlement';
import { getDb } from '@/lib/db';
import { db } from '@/lib/db';
import { createTrade, deleteTrade, duplicateTrade, setReviewed, updateTrade } from '@/lib/services/trades';
import { deleteAccount, saveAccount } from '@/lib/services/accounts';
import { deleteStrategy, saveStrategy } from '@/lib/services/strategies';
import { saveReview } from '@/lib/services/reviews';
import { deleteNote, saveNote } from '@/lib/services/notes';
import { saveInstrument } from '@/lib/services/instruments';
import { instrumentSchema } from '@htt/validation';
import {
  activateFixtureSubscription,
  cancelFixtureSubscription,
  expireFixtureSubscription,
  openBillingPortal,
  resumeSubscription,
} from '@/lib/billing/service';
import { audit } from '@/lib/audit';
import { requestOrigin, safeRedirectPath } from '@/lib/http-security';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { resendVerification } from '@/lib/auth/account';
import { fromZonedTime } from 'date-fns-tz';

async function currentUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return user;
}

async function guardWrite(): Promise<SessionUser> {
  const user = await currentUser();
  try {
    await requireWriteAccess(user);
  } catch {
    redirect('/billing?readonly=1');
  }
  return user;
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return value == null ? '' : String(value);
}

function nullableNumber(formData: FormData, key: string): number | null {
  const raw = text(formData, key).trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function list(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .flatMap((value) => String(value).split(','))
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * datetime-local fields arrive as wall-clock time in the customer's timezone.
 * Convert with the account timezone so a 09:30 entry stays 09:30 New York time
 * regardless of where the server runs.
 */
function zonedIso(value: string, timezone: string): string {
  if (!value) return '';
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(value)) {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : '';
  }
  const parsed = fromZonedTime(value, timezone);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : '';
}

function tradeFromForm(formData: FormData, timezone: string) {
  return {
    accountId: text(formData, 'accountId'),
    symbol: text(formData, 'symbol'),
    direction: text(formData, 'direction'),
    quantity: text(formData, 'quantity'),
    entryPrice: text(formData, 'entryPrice'),
    exitPrice: text(formData, 'exitPrice'),
    entryTime: zonedIso(text(formData, 'entryTime'), timezone),
    exitTime: zonedIso(text(formData, 'exitTime'), timezone),
    stopLoss: nullableNumber(formData, 'stopLoss'),
    takeProfit: nullableNumber(formData, 'takeProfit'),
    fees: nullableNumber(formData, 'fees') ?? 0,
    financing: nullableNumber(formData, 'financing') ?? 0,
    swap: nullableNumber(formData, 'swap') ?? 0,
    funding: nullableNumber(formData, 'funding') ?? 0,
    fxRate: nullableNumber(formData, 'fxRate') ?? 1,
    brokerPnl: nullableNumber(formData, 'brokerPnl'),
    pnlOverride: nullableNumber(formData, 'pnlOverride'),
    strategyId: text(formData, 'strategyId') || null,
    session: text(formData, 'session') || null,
    setupQuality: nullableNumber(formData, 'setupQuality'),
    grade: text(formData, 'grade') || null,
    emotion: text(formData, 'emotion') || null,
    mistakes: list(formData, 'mistakes'),
    tags: list(formData, 'tags'),
    lessons: text(formData, 'lessons'),
    notes: text(formData, 'notes'),
    reviewed: text(formData, 'reviewed') === 'on',
  };
}

export async function createTradeAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = tradeSchema.safeParse(tradeFromForm(formData, user.timezone));
  if (!parsed.success) {
    const message = encodeURIComponent(parsed.error.issues[0]?.message ?? 'Check the trade fields.');
    redirect(`/ledger?new=1&error=${message}`);
  }
  let id: string;
  try {
    const trade = await createTrade(user.id, parsed.data, { source: 'manual' });
    id = trade.id;
  } catch (error) {
    const message = encodeURIComponent(error instanceof Error ? error.message : 'Could not save the trade.');
    redirect(`/ledger?new=1&error=${message}`);
  }
  revalidatePath('/ledger');
  revalidatePath('/dashboard');
  revalidatePath('/calendar');
  redirect(`/ledger/${id}?created=1`);
}

export async function updateTradeAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const id = text(formData, 'id');
  const parsed = tradeSchema.safeParse(tradeFromForm(formData, user.timezone));
  if (!parsed.success) {
    const message = encodeURIComponent(parsed.error.issues[0]?.message ?? 'Check the trade fields.');
    redirect(`/ledger/${id}?edit=1&error=${message}`);
  }
  try {
    await updateTrade(user.id, id, parsed.data);
  } catch (error) {
    const message = encodeURIComponent(error instanceof Error ? error.message : 'Could not update the trade.');
    redirect(`/ledger/${id}?edit=1&error=${message}`);
  }
  revalidatePath('/ledger');
  revalidatePath(`/ledger/${id}`);
  redirect(`/ledger/${id}?updated=1`);
}

export async function deleteTradeAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  await deleteTrade(user.id, text(formData, 'id'));
  revalidatePath('/ledger');
  revalidatePath('/dashboard');
  redirect('/ledger?deleted=1');
}

export async function duplicateTradeAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const copy = await duplicateTrade(user.id, text(formData, 'id'));
  revalidatePath('/ledger');
  redirect(`/ledger/${copy.id}?created=1`);
}

export async function reviewTradesAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const ids = list(formData, 'ids').filter((id) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  );
  const reviewed = text(formData, 'reviewed') === 'true';
  const changed = await setReviewed(user.id, ids, reviewed);

  // Return to the filtered ledger the customer acted from, never an
  // arbitrary destination supplied by the request.
  const requested = text(formData, 'next');
  const safe = requested.startsWith('/ledger') ? safeRedirectPath(requested, '/ledger') : '/ledger';
  const destination = new URL(safe, 'http://local.invalid');
  const target =
    destination.pathname === '/ledger' ? destination : new URL('/ledger', 'http://local.invalid');
  target.searchParams.set('reviewed', String(changed));
  target.searchParams.set('state', reviewed ? 'reviewed' : 'unreviewed');

  revalidatePath('/ledger');
  redirect(`${target.pathname}${target.search}`);
}

export async function saveAccountAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = accountSchema.safeParse({
    id: text(formData, 'id') || undefined,
    name: text(formData, 'name'),
    firm: text(formData, 'firm'),
    externalAccountId: text(formData, 'externalAccountId'),
    type: text(formData, 'type') || 'personal',
    startingBalance: text(formData, 'startingBalance') || 0,
    profitTarget: nullableNumber(formData, 'profitTarget'),
    maxLoss: nullableNumber(formData, 'maxLoss'),
    dailyLossLimit: nullableNumber(formData, 'dailyLossLimit'),
    consistencyPct: nullableNumber(formData, 'consistencyPct'),
    status: text(formData, 'status') || 'active',
    currency: text(formData, 'currency') || 'USD',
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) redirect('/accounts?error=invalid');
  await saveAccount(user.id, parsed.data);
  revalidatePath('/accounts');
  redirect('/accounts?saved=1');
}

export async function deleteAccountAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  await deleteAccount(user.id, text(formData, 'id'));
  revalidatePath('/accounts');
  redirect('/accounts?deleted=1');
}

export async function saveStrategyAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = strategySchema.safeParse({
    id: text(formData, 'id') || undefined,
    name: text(formData, 'name'),
    description: text(formData, 'description'),
    entryRules: text(formData, 'entryRules'),
    exitRules: text(formData, 'exitRules'),
    riskManagement: text(formData, 'riskManagement'),
    confluences: text(formData, 'confluences'),
    sessions: list(formData, 'sessions'),
    instruments: list(formData, 'instruments'),
    checklist: text(formData, 'checklist')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) redirect('/playbook?error=invalid');
  await saveStrategy(user.id, parsed.data);
  revalidatePath('/playbook');
  redirect('/playbook?saved=1');
}

export async function deleteStrategyAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  await deleteStrategy(user.id, text(formData, 'id'));
  revalidatePath('/playbook');
  redirect('/playbook?deleted=1');
}

export async function saveReviewAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = reviewSchema.safeParse({
    date: text(formData, 'date'),
    scope: text(formData, 'scope') || 'daily',
    accountId: text(formData, 'accountId') || null,
    wentWell: text(formData, 'wentWell'),
    wentWrong: text(formData, 'wentWrong'),
    planAdherence: nullableNumber(formData, 'planAdherence'),
    emotionalState: text(formData, 'emotionalState'),
    bestSetup: text(formData, 'bestSetup'),
    biggestMistake: text(formData, 'biggestMistake'),
    lessons: text(formData, 'lessons'),
    nextSession: text(formData, 'nextSession'),
    notes: text(formData, 'notes'),
  });
  if (!parsed.success) redirect(`/review?date=${text(formData, 'date')}&error=invalid`);
  await saveReview(user.id, { ...parsed.data, accountId: parsed.data.accountId ?? null });
  revalidatePath('/review');
  redirect(`/review?saved=1&date=${parsed.data.date}`);
}

export async function saveDashboardDayJournalAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await guardWrite();
  const date = text(formData, 'date');
  const notes = text(formData, 'notes');
  if (!date) return { ok: false };
  await saveReview(user.id, {
    date,
    scope: 'daily',
    accountId: null,
    wentWell: '',
    wentWrong: '',
    planAdherence: null,
    emotionalState: '',
    bestSetup: '',
    biggestMistake: '',
    lessons: '',
    nextSession: '',
    notes,
  });
  revalidatePath('/dashboard');
  revalidatePath('/review');
  return { ok: true };
}

export async function saveNoteAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = noteSchema.safeParse({
    id: text(formData, 'id') || undefined,
    title: text(formData, 'title'),
    body: text(formData, 'body'),
    tags: list(formData, 'tags'),
    pinned: text(formData, 'pinned') === 'on',
  });
  if (!parsed.success) redirect('/notebook?error=invalid');
  await saveNote(user.id, parsed.data);
  revalidatePath('/notebook');
  redirect('/notebook?saved=1');
}

export async function deleteNoteAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  await deleteNote(user.id, text(formData, 'id'));
  revalidatePath('/notebook');
  redirect('/notebook?deleted=1');
}

export async function saveInstrumentAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const parsed = instrumentSchema.safeParse({
    symbol: text(formData, 'symbol'),
    name: text(formData, 'name'),
    assetClass: text(formData, 'assetClass') || 'custom',
    tickSize: text(formData, 'tickSize') || 0.01,
    tickValue: text(formData, 'tickValue') || 0.01,
    pointValue: nullableNumber(formData, 'pointValue') ?? undefined,
    pipSize: nullableNumber(formData, 'pipSize'),
    lotSize: nullableNumber(formData, 'lotSize'),
    contractMultiplier: nullableNumber(formData, 'contractMultiplier'),
    currency: text(formData, 'currency') || 'USD',
    defaultFees: text(formData, 'defaultFees') || 0,
    sector: text(formData, 'sector'),
  });
  if (!parsed.success) redirect('/settings?section=instruments&error=invalid');
  await saveInstrument(user.id, parsed.data);
  revalidatePath('/settings');
  redirect('/settings?section=instruments&saved=instrument');
}

export async function reverseImportAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const batchId = text(formData, 'batchId');
  const { reverseImport } = await import('@/lib/services/imports');
  let removed = 0;
  try {
    removed = await reverseImport(user.id, batchId);
  } catch {
    redirect('/import?error=reverse');
  }
  revalidatePath('/import');
  revalidatePath('/ledger');
  redirect(`/import?reversed=${removed}`);
}

/* -------------------------------------------------------------------------- */
/* Two-factor authentication (security settings, available even read-only)     */
/* -------------------------------------------------------------------------- */

async function currentSessionUser() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/settings');
  return user;
}

export async function beginMfaAction(): Promise<void> {
  const user = await currentSessionUser();
  const { beginMfaEnrolment } = await import('@/lib/auth/mfa');
  try {
    await beginMfaEnrolment(user.id);
  } catch {
    redirect('/settings?section=security&error=mfa');
  }
  revalidatePath('/settings');
  redirect('/settings?section=security&mfa=started');
}

export async function confirmMfaAction(formData: FormData): Promise<void> {
  const user = await currentSessionUser();
  const { confirmMfaEnrolment } = await import('@/lib/auth/mfa');
  const codes = await confirmMfaEnrolment(user.id, text(formData, 'code'));
  if (!codes) redirect('/settings?section=security&mfa=invalid');
  revalidatePath('/settings');
  redirect('/settings?section=security&mfa=enabled');
}

export async function cancelMfaAction(): Promise<void> {
  const user = await currentSessionUser();
  const { cancelMfaEnrolment } = await import('@/lib/auth/mfa');
  await cancelMfaEnrolment(user.id);
  revalidatePath('/settings');
  redirect('/settings?section=security&mfa=cancelled');
}

export async function disableMfaAction(formData: FormData): Promise<void> {
  const user = await currentSessionUser();
  const { disableMfa } = await import('@/lib/auth/mfa');
  const ok = await disableMfa(user.id, text(formData, 'password'), text(formData, 'code'));
  revalidatePath('/settings');
  redirect(`/settings?section=security&mfa=${ok ? 'disabled' : 'disable_failed'}`);
}

export async function dismissRecoveryCodesAction(): Promise<void> {
  await currentSessionUser();
  const { clearRecoveryCodesCookie } = await import('@/lib/auth/mfa');
  await clearRecoveryCodesCookie();
  revalidatePath('/settings');
  redirect('/settings?section=security');
}

export async function saveSettingsAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  const timezone = text(formData, 'timezone') || 'America/New_York';
  const currency = (text(formData, 'currency') || 'USD').toUpperCase().slice(0, 3);
  const sessionStart = /^\d{2}:\d{2}$/.test(text(formData, 'sessionStart')) ? text(formData, 'sessionStart') : '18:00';
  const sessionEnd = /^\d{2}:\d{2}$/.test(text(formData, 'sessionEnd')) ? text(formData, 'sessionEnd') : '17:00';
  const displayName = text(formData, 'displayName').slice(0, 80);

  await getDb()
    .update(users)
    .set({ timezone, currency, sessionStart, sessionEnd, displayName, updatedAt: new Date() })
    .where(eq(users.id, user.id));
  revalidatePath('/settings');
  redirect('/settings?saved=preferences');
}

export async function revokeSessionAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  const id = text(formData, 'id');
  if (!id) redirect('/sessions');
  await getDb()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, user.id), eq(sessions.id, id)));
  revalidatePath('/sessions');
  redirect('/sessions?revoked=1');
}

export async function revokeOtherSessionsAction(): Promise<void> {
  const user = await currentUser();
  const headerList = await headers();
  await getDb()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, user.id)));
  await audit({
    actorId: user.id,
    actorRole: 'customer',
    action: 'session.revoke_all',
    ip: clientIp(headerList),
  });
  redirect('/login?revoked=all');
}

export async function fixtureCheckoutAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  const plan = text(formData, 'plan') === 'annual' ? 'annual' : 'monthly';
  try {
    await activateFixtureSubscription(user.id, plan);
  } catch {
    redirect('/billing?error=billing');
  }
  revalidatePath('/billing');
  revalidatePath('/dashboard');
  redirect('/billing?activated=1');
}

export async function cancelSubscriptionAction(): Promise<void> {
  const user = await currentUser();
  const headerList = await headers();
  const entitlements = await import('@/lib/entitlement').then((module) => module.getEntitlement(user));
  const sub = await import('@/lib/billing/service').then((module) => module.getSubscription(user.id));
  if (sub?.provider === 'stripe') {
    let url = '/billing?error=billing';
    try {
      url = await openBillingPortal(user.id, requestOrigin(headerList));
    } catch {
      // Keep the user on Billing with an actionable error instead of a 500.
    }
    redirect(url);
  }
  await cancelFixtureSubscription(user.id);
  revalidatePath('/billing');
  redirect(`/billing?canceled=1&state=${entitlements.state}`);
}

export async function expireFixtureSubscriptionAction(): Promise<void> {
  const user = await currentUser();
  try {
    await expireFixtureSubscription(user.id);
  } catch {
    redirect('/billing?error=billing');
  }
  revalidatePath('/billing');
  revalidatePath('/dashboard');
  redirect('/billing?expired=1');
}

export async function resumeSubscriptionAction(): Promise<void> {
  const user = await currentUser();
  const headerList = await headers();
  const sub = await import('@/lib/billing/service').then((module) => module.getSubscription(user.id));
  if (sub?.provider === 'stripe') {
    let url = '/billing?error=billing';
    try {
      url = await openBillingPortal(user.id, requestOrigin(headerList));
    } catch {
      // Keep the user on Billing with an actionable error instead of a 500.
    }
    redirect(url);
  }
  await resumeSubscription(user.id);
  revalidatePath('/billing');
  redirect('/billing?resumed=1');
}

export async function openPortalAction(): Promise<void> {
  const user = await currentUser();
  const headerList = await headers();
  let url = '/billing?error=billing';
  try {
    url = await openBillingPortal(user.id, requestOrigin(headerList));
  } catch {
    // Keep the user on Billing with an actionable error instead of a 500.
  }
  redirect(url);
}

export async function resendVerificationAction(): Promise<void> {
  const user = await currentUser();
  const limit = await rateLimit(`verify-resend:${user.id}`, 3, 60 * 60);
  if (!limit.allowed) redirect('/settings?section=security&verification=rate');
  const headerList = await headers();
  try {
    await resendVerification(user.id, {
      ip: clientIp(headerList),
      userAgent: headerList.get('user-agent') ?? '',
    });
  } catch {
    redirect('/settings?section=security&verification=error');
  }
  redirect('/settings?section=security&verification=sent');
}

export async function resetJournalAction(formData: FormData): Promise<void> {
  const user = await guardWrite();
  if (text(formData, 'confirmReset') !== 'RESET') {
    redirect('/settings?section=danger&error=reset_confirm');
  }
  await db();
  const headerList = await headers();
  const database = getDb();
  await database.delete(tradeImages).where(eq(tradeImages.userId, user.id));
  await database.delete(trades).where(eq(trades.userId, user.id));
  await database.delete(reviews).where(eq(reviews.userId, user.id));
  await database.delete(notebookEntries).where(eq(notebookEntries.userId, user.id));
  await database.delete(importBatches).where(eq(importBatches.userId, user.id));
  await audit({
    actorId: user.id,
    actorRole: 'customer',
    action: 'journal.reset',
    targetType: 'user',
    targetId: user.id,
    ip: clientIp(headerList),
  });
  revalidatePath('/dashboard');
  revalidatePath('/ledger');
  revalidatePath('/calendar');
  revalidatePath('/analytics');
  revalidatePath('/vault');
  redirect('/settings?section=danger&reset=1');
}

export async function deleteMyAccountAction(formData: FormData): Promise<void> {
  const user = await currentUser();
  if (text(formData, 'confirm') !== user.email) redirect('/settings?section=danger&error=confirm');
  await db();
  const headerList = await headers();
  await getDb()
    .update(users)
    .set({ deletedAt: new Date(), updatedAt: new Date(), email: `deleted+${user.id}@invalid.local` })
    .where(eq(users.id, user.id));
  await getDb()
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.userId, user.id));
  await audit({
    actorId: user.id,
    actorRole: 'customer',
    action: 'account.delete',
    targetType: 'user',
    targetId: user.id,
    ip: clientIp(headerList),
  });
  redirect('/?deleted=1');
}
