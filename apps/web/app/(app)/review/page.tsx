import type { Metadata } from 'next';
import Link from 'next/link';
import { Target } from 'lucide-react';
import { Badge, Button, EmptyState, Field, Input, Notice, Select, Textarea } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/entitlement';
import { listReviews } from '@/lib/services/reviews';
import { listAccounts } from '@/lib/services/accounts';
import { listTrades } from '@/lib/services/trades';
import { saveReviewAction } from '@/app/(app)/actions';
import { dayBuckets, summarize } from '@htt/analytics';
import { EMOTIONS } from '@htt/engine';
import { money, pct, pnlClass, formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Review Room' };

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function scopeRange(date: string, scope: 'daily' | 'weekly' | 'monthly') {
  const base = new Date(`${date}T12:00:00Z`);
  if (scope === 'daily') return { from: date, to: date };
  if (scope === 'weekly') {
    const offset = (base.getUTCDay() + 6) % 7;
    const start = new Date(base);
    start.setUTCDate(start.getUTCDate() - offset);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    return { from: dayKey(start), to: dayKey(end) };
  }
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1, 12));
  const end = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0, 12));
  return { from: dayKey(start), to: dayKey(end) };
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; scope?: string; saved?: string; error?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const scope = params.scope === 'weekly' || params.scope === 'monthly' ? params.scope : 'daily';
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: user.timezone });
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayKey;

  const [reviews, accounts, trades, entitlement] = await Promise.all([
    listReviews(user.id),
    listAccounts(user.id),
    listTrades(user.id, { from: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000), limit: 20000 }),
    getEntitlement(user),
  ]);

  const existing = reviews.find((review) => review.scope === scope && review.date === date);
  const buckets = dayBuckets(trades, user.timezone, user.sessionEnd);
  const day = buckets.get(date);
  const range = scopeRange(date, scope);
  const scopedTrades = [...buckets.entries()]
    .filter(([key]) => key >= range.from && key <= range.to)
    .flatMap(([, bucket]) => bucket.trades);
  const scopeSummary = summarize(scopedTrades, user.timezone, 0, user.sessionEnd);
  const recent = [...reviews].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 16);
  const reviewedDays = reviews.filter((review) => review.scope === 'daily').length;
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));
  const scopeLabel =
    scope === 'daily'
      ? formatDate(new Date(`${date}T12:00:00Z`), user.timezone)
      : `${formatDate(new Date(`${range.from}T12:00:00Z`), user.timezone)} – ${formatDate(
          new Date(`${range.to}T12:00:00Z`),
          user.timezone
        )}`;

  return (
    <div>
      <PageHeader
        title="Review Room"
        description={`${reviewedDays} daily review${reviewedDays === 1 ? '' : 's'} on record · ${accounts.length} account${accounts.length === 1 ? '' : 's'}`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Review saved.</Notice></div> : null}
      {params.error ? <div className="mb-4"><Notice tone="danger">Check the review fields and try again.</Notice></div> : null}

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2 border-b border-[color:var(--color-line-soft)] pb-3">
        <Field label="Date" htmlFor="review-date" className="w-[160px]">
          <Input id="review-date" type="date" name="date" defaultValue={date} />
        </Field>
        <Field label="Scope" htmlFor="review-scope" className="w-[132px]">
          <Select id="review-scope" name="scope" defaultValue={scope}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
        </Field>
        <Button type="submit" variant="secondary" size="sm" className="mb-0.5">
          Load period
        </Button>
        <Link
          href="/review"
          className="mb-1 inline-flex h-8 items-center px-2 text-[11.5px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
        >
          Today
        </Link>
      </form>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,820px)_minmax(260px,1fr)] xl:items-start">
        <div className="min-w-0">
          <section className="rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-panel)]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[color:var(--color-line-soft)] px-4 py-3">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
                  {scope === 'daily' ? 'Session' : `${scope} review period`}
                </p>
                <h2 className="mt-0.5 text-[13.5px] font-semibold text-[color:var(--color-ink)]">{scopeLabel}</h2>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={scopeSummary.count > 0 ? (scopeSummary.netPnl >= 0 ? 'gain' : 'loss') : 'neutral'}>
                  {money(scopeSummary.netPnl, user.currency, true)}
                </Badge>
                <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                  {scopeSummary.count} trades · {pct(scopeSummary.winRate)}
                </span>
              </div>
            </div>

            <dl className="grid grid-cols-2 divide-x divide-[color:var(--color-line-soft)] border-b border-[color:var(--color-line-soft)] sm:grid-cols-4">
              {[
                ['Net P&L', money(scopeSummary.netPnl, user.currency, true), pnlClass(scopeSummary.netPnl)],
                ['Trades', String(scopeSummary.count), 'text-[color:var(--color-ink)]'],
                ['Win rate', pct(scopeSummary.winRate), 'text-[color:var(--color-ink)]'],
                ['Plan adherence', existing?.planAdherence ? `${existing.planAdherence}/10` : '—', 'text-[color:var(--color-ink)]'],
              ].map(([label, value, tone]) => (
                <div key={label} className="px-4 py-2.5">
                  <dt className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">{label}</dt>
                  <dd className={`mt-0.5 font-mono text-[12px] ${tone}`}>{value}</dd>
                </div>
              ))}
            </dl>

            <div className="border-b border-[color:var(--color-line-soft)] px-4 py-2.5">
              <p className="text-[9.5px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">
                Trades closed on this date
              </p>
              {day && day.trades.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {day.trades.map((trade) => (
                    <Link
                      key={trade.id}
                      href={`/ledger/${trade.id}`}
                      className={`rounded border border-[color:var(--color-line-soft)] px-1.5 py-0.5 font-mono text-[10px] ${pnlClass(trade.pnlOverride ?? trade.netPnl)}`}
                    >
                      {trade.symbol}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[color:var(--color-muted-dim)]">No trades closed on this day.</p>
              )}
            </div>

            <form action={saveReviewAction} className="px-4 py-4">
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="scope" value={scope} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Account" htmlFor="accountId" hint="saved with review">
                  <Select id="accountId" name="accountId" defaultValue={existing?.accountId ?? ''}>
                    <option value="">All accounts</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Plan adherence" htmlFor="planAdherence" hint="1–10">
                  <Input id="planAdherence" name="planAdherence" type="number" min="1" max="10" defaultValue={existing?.planAdherence ?? ''} />
                </Field>
                <Field label="Emotional state" htmlFor="emotionalState">
                  <Select id="emotionalState" name="emotionalState" defaultValue={existing?.emotionalState ?? ''}>
                    <option value="">Unrecorded</option>
                    {EMOTIONS.map((emotion) => (
                      <option key={emotion} value={emotion}>
                        {emotion}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
                  What happened
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <Field label="What went well" htmlFor="wentWell">
                    <Textarea id="wentWell" name="wentWell" rows={3} defaultValue={existing?.wentWell ?? ''} />
                  </Field>
                  <Field label="What went wrong" htmlFor="wentWrong">
                    <Textarea id="wentWrong" name="wentWrong" rows={3} defaultValue={existing?.wentWrong ?? ''} />
                  </Field>
                </div>
              </div>

              <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
                  What you learned
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <Field label="Best setup" htmlFor="bestSetup">
                    <Input id="bestSetup" name="bestSetup" defaultValue={existing?.bestSetup ?? ''} />
                  </Field>
                  <Field label="Biggest mistake" htmlFor="biggestMistake">
                    <Input id="biggestMistake" name="biggestMistake" defaultValue={existing?.biggestMistake ?? ''} />
                  </Field>
                </div>
                <div className="mt-3">
                  <Field label="Lessons" htmlFor="lessons">
                    <Textarea id="lessons" name="lessons" rows={3} defaultValue={existing?.lessons ?? ''} />
                  </Field>
                </div>
              </div>

              <div className="mt-4 border-t border-[color:var(--color-line-soft)] pt-3">
                <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
                  What comes next
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <Field label="Plan for next session" htmlFor="nextSession">
                    <Textarea id="nextSession" name="nextSession" rows={3} defaultValue={existing?.nextSession ?? ''} />
                  </Field>
                  <Field label="Notes" htmlFor="notes">
                    <Textarea id="notes" name="notes" rows={3} defaultValue={existing?.notes ?? ''} />
                  </Field>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[color:var(--color-line-soft)] pt-3">
                <p className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                  {existing ? `Last saved review for ${scopeLabel}.` : 'New review for this period.'}
                </p>
                <Button type="submit" disabled={!entitlement.active} size="sm">
                  {existing ? 'Update review' : 'Save review'}
                </Button>
              </div>
            </form>
          </section>
        </div>

        <aside className="space-y-3 xl:sticky xl:top-[72px]">
          <Panel title="Recent reviews" description="Newest first.">
            {recent.length === 0 ? (
              <EmptyState icon={<Target size={20} />} title="No reviews yet" description="A daily review is the cheapest edge you can build." />
            ) : (
              <ul className="divide-y divide-[color:var(--color-line-soft)]">
                {recent.map((review) => (
                  <li key={review.id}>
                    <Link
                      href={`/review?date=${review.date}&scope=${review.scope}`}
                      className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 hover:text-[color:var(--color-ink)]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-[11px] text-[color:var(--color-muted)]">
                          {formatDate(new Date(`${review.date}T12:00:00Z`), user.timezone)}
                        </span>
                        <Badge>{review.scope}</Badge>
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px] text-[color:var(--color-muted-dim)]">
                        {review.planAdherence ? `${review.planAdherence}/10` : '—'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Context" description="Fields are optional; unrecorded data is never inferred.">
            <dl className="space-y-2 text-[11.5px]">
              {[
                ['Daily reviews', reviews.filter((review) => review.scope === 'daily').length],
                ['Weekly reviews', reviews.filter((review) => review.scope === 'weekly').length],
                ['Monthly reviews', reviews.filter((review) => review.scope === 'monthly').length],
                ['Accounts', accountName.size],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex justify-between">
                  <dt className="text-[color:var(--color-muted)]">{label}</dt>
                  <dd className="font-mono text-[color:var(--color-ink)]">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
