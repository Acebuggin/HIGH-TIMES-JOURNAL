import type { Metadata } from 'next';
import Link from 'next/link';
import { Target } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, Notice, Select, Textarea } from '@/components/ui';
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
  const daySummary = summarize(day?.trades ?? [], user.timezone, 0, user.sessionEnd);
  const recent = [...reviews].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  const reviewedDays = reviews.filter((review) => review.scope === 'daily').length;
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));

  return (
    <div>
      <PageHeader
        title="Review Room"
        description={`${reviewedDays} daily review${reviewedDays === 1 ? '' : 's'} on record · ${accounts.length} account${accounts.length === 1 ? '' : 's'}`}
      />

      {params.saved ? <div className="mb-4"><Notice tone="success">Review saved.</Notice></div> : null}
      {params.error ? <div className="mb-4"><Notice tone="danger">Check the review fields and try again.</Notice></div> : null}

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Card className="p-5">
          <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Date</label>
              <input
                type="date"
                name="date"
                defaultValue={date}
                className="h-9 rounded-lg border border-[color:var(--color-line)] bg-[#070b14] px-2.5 text-[12px] text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase tracking-wider text-[color:var(--color-muted-dim)]">Scope</label>
              <Select name="scope" defaultValue={scope} className="h-9 w-auto text-[12px]">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </Select>
            </div>
            <button type="submit" className="h-9 rounded-lg bg-white/[0.06] px-3 text-[12px] text-white hover:bg-white/[0.1]">
              Load
            </button>
          </form>

          <div className="mb-4 rounded-xl border border-[color:var(--color-line-soft)] bg-black/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-white">{formatDate(new Date(`${date}T12:00:00Z`), user.timezone)}</p>
              <div className="flex items-center gap-2">
                <Badge tone={(daySummary.count ?? 0) > 0 ? (daySummary.netPnl >= 0 ? 'gain' : 'loss') : 'neutral'}>
                  {money(daySummary.netPnl, user.currency, true)}
                </Badge>
                <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                  {daySummary.count} trades · {pct(daySummary.winRate)}
                </span>
              </div>
            </div>
            {day && day.trades.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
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

          <form action={saveReviewAction} className="space-y-3">
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="scope" value={scope} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Account" htmlFor="accountId" hint="optional">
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
            <Field label="What went well" htmlFor="wentWell">
              <Textarea id="wentWell" name="wentWell" rows={2} defaultValue={existing?.wentWell ?? ''} />
            </Field>
            <Field label="What went wrong" htmlFor="wentWrong">
              <Textarea id="wentWrong" name="wentWrong" rows={2} defaultValue={existing?.wentWrong ?? ''} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Best setup" htmlFor="bestSetup">
                <Input id="bestSetup" name="bestSetup" defaultValue={existing?.bestSetup ?? ''} />
              </Field>
              <Field label="Biggest mistake" htmlFor="biggestMistake">
                <Input id="biggestMistake" name="biggestMistake" defaultValue={existing?.biggestMistake ?? ''} />
              </Field>
            </div>
            <Field label="Lessons" htmlFor="lessons">
              <Textarea id="lessons" name="lessons" rows={3} defaultValue={existing?.lessons ?? ''} />
            </Field>
            <Field label="Plan for next session" htmlFor="nextSession">
              <Textarea id="nextSession" name="nextSession" rows={2} defaultValue={existing?.nextSession ?? ''} />
            </Field>
            <Field label="Notes" htmlFor="notes">
              <Textarea id="notes" name="notes" rows={2} defaultValue={existing?.notes ?? ''} />
            </Field>
            <Button type="submit" disabled={!entitlement.active}>
              {existing ? 'Update review' : 'Save review'}
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Panel title="Recent reviews" description="Newest first.">
            {recent.length === 0 ? (
              <EmptyState icon={<Target size={20} />} title="No reviews yet" description="A daily review is the cheapest edge you can build." />
            ) : (
              <ul className="space-y-1.5">
                {recent.map((review) => (
                  <li key={review.id}>
                    <Link
                      href={`/review?date=${review.date}&scope=${review.scope}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2 hover:border-[color:var(--color-blue-500)]/40"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-[11px] text-[color:var(--color-muted)]">{formatDate(new Date(`${review.date}T12:00:00Z`), user.timezone)}</span>
                        <Badge>{review.scope}</Badge>
                      </span>
                      <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                        {review.planAdherence ? `${review.planAdherence}/10` : '—'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Context" description="Fields are optional; unrecorded data is never inferred.">
            <dl className="space-y-2 text-[12px]">
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Daily reviews</dt>
                <dd className="font-mono text-white">{reviews.filter((review) => review.scope === 'daily').length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Weekly reviews</dt>
                <dd className="font-mono text-white">{reviews.filter((review) => review.scope === 'weekly').length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Monthly reviews</dt>
                <dd className="font-mono text-white">{reviews.filter((review) => review.scope === 'monthly').length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Accounts</dt>
                <dd className="font-mono text-white">{accountName.size}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
