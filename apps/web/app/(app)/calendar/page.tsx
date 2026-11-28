import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { listTrades } from '@/lib/services/trades';
import { listReviews } from '@/lib/services/reviews';
import { listAccounts } from '@/lib/services/accounts';
import { calendarMonth, dayBuckets, tradingDayInTz } from '@htt/analytics';
import { money, pct, pnlClass, formatDateTime } from '@/lib/utils';
import { CalendarDays } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Trading Calendar' };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: user.timezone });
  const monthParam = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : todayKey.slice(0, 7);
  const [year, monthNumber] = monthParam.split('-').map(Number) as [number, number];
  const monthIndex = monthNumber - 1;

  const [trades, reviews, accounts] = await Promise.all([
    listTrades(user.id, { limit: 20000 }),
    listReviews(user.id),
    listAccounts(user.id),
  ]);

  const days = calendarMonth(trades, year, monthIndex, user.timezone, reviews, user.sessionEnd);
  const buckets = dayBuckets(trades, user.timezone, user.sessionEnd);
  const selectedDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayKey;
  const selectedTrades = (buckets.get(selectedDate)?.trades ?? []).sort(
    (a, b) => new Date(a.exitTime).getTime() - new Date(b.exitTime).getTime()
  );
  const selectedReview = reviews.find((review) => review.scope === 'daily' && review.date === selectedDate);
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));

  const monthNet = days.reduce((sum, day) => sum + day.netPnl, 0);
  const monthTrades = days.reduce((sum, day) => sum + day.trades, 0);
  const monthWins = days.reduce((sum, day) => sum + day.wins, 0);
  const greenDays = days.filter((day) => day.netPnl > 0).length;
  const redDays = days.filter((day) => day.netPnl < 0).length;

  const prev = monthIndex === 0 ? `${year - 1}-12` : `${year}-${String(monthIndex).padStart(2, '0')}`;
  const next = monthIndex === 11 ? `${year + 1}-01` : `${year}-${String(monthIndex + 2).padStart(2, '0')}`;
  const leadingBlanks = new Date(year, monthIndex, 1).getDay();
  const monthLabel = new Date(year, monthIndex, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const maxAbs = Math.max(1, ...days.map((day) => Math.abs(day.netPnl)));

  return (
    <div>
      <PageHeader
        title="Trading Calendar"
        description={`${monthLabel} · ${monthTrades} trades · ${greenDays} green / ${redDays} red sessions`}
        actions={
          <div className="flex items-center gap-1">
            <Link
              href={`/calendar?month=${prev}&date=${selectedDate}`}
              className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] text-[color:var(--color-muted)] hover:text-white"
            >
              ← {prev}
            </Link>
            <Link
              href={`/calendar?month=${todayKey.slice(0, 7)}&date=${todayKey}`}
              className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] text-[color:var(--color-muted)] hover:text-white"
            >
              Today
            </Link>
            <Link
              href={`/calendar?month=${next}&date=${selectedDate}`}
              className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-[11.5px] text-[color:var(--color-muted)] hover:text-white"
            >
              {next} →
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-white">{monthLabel}</p>
            <Badge tone={monthNet >= 0 ? 'gain' : 'loss'}>{money(monthNet, user.currency, true)}</Badge>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((day) => (
              <div key={day} className="pb-1 text-center text-[9.5px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">
                {day}
              </div>
            ))}
            {Array.from({ length: leadingBlanks }).map((_, index) => (
              <div key={`blank-${index}`} />
            ))}
            {days.map((day) => {
              const intensity = Math.min(Math.abs(day.netPnl) / maxAbs, 1);
              const isSelected = day.date === selectedDate;
              const isToday = day.date === todayKey;
              return (
                <Link
                  key={day.date}
                  href={`/calendar?month=${monthParam}&date=${day.date}`}
                  className={`relative min-h-[74px] rounded-lg border p-1.5 transition-colors ${
                    isSelected
                      ? 'border-[color:var(--color-blue-500)]/70 ring-1 ring-[color:var(--color-blue-500)]/40'
                      : 'border-[color:var(--color-line-soft)] hover:border-white/20'
                  }`}
                  style={{
                    background:
                      day.trades === 0
                        ? 'rgba(255,255,255,0.012)'
                        : day.netPnl >= 0
                          ? `rgba(47,212,138,${0.06 + intensity * 0.3})`
                          : `rgba(255,90,106,${0.06 + intensity * 0.3})`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] ${isToday ? 'font-semibold text-white' : 'text-[color:var(--color-muted)]'}`}>
                      {Number(day.date.slice(8))}
                    </span>
                    <div className="flex items-center gap-1">
                      {day.screenshots > 0 ? <span className="text-[8px] text-[color:var(--color-muted-dim)]">◧{day.screenshots}</span> : null}
                      {day.hasReview ? <span className="h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]" /> : null}
                    </div>
                  </div>
                  {day.trades > 0 ? (
                    <>
                      <p className={`mt-1 text-[10.5px] font-medium tnum ${pnlClass(day.netPnl)}`}>
                        {money(day.netPnl, user.currency, true)}
                      </p>
                      <p className="text-[9px] text-[color:var(--color-muted-dim)]">
                        {day.trades}t · {pct(day.winRate, 0)}
                      </p>
                    </>
                  ) : (
                    <p className="mt-3 text-[9px] text-[color:var(--color-muted-dim)]">—</p>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[10px] text-[color:var(--color-muted-dim)]">
            <span>{monthTrades} trades</span>
            <span>{monthWins} wins</span>
            <span>win rate {pct(monthTrades ? monthWins / monthTrades : null)}</span>
            <span>◧ screenshots</span>
            <span>● review written</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Panel
            title={new Date(`${selectedDate}T12:00:00Z`).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
            description={
              selectedTrades.length > 0
                ? `${selectedTrades.length} trade${selectedTrades.length === 1 ? '' : 's'} · ${money(
                    selectedTrades.reduce((sum, trade) => sum + (trade.pnlOverride ?? trade.netPnl), 0),
                    user.currency,
                    true
                  )}`
                : 'No trades closed on this trading day.'
            }
          >
            {selectedTrades.length === 0 ? (
              <p className="py-4 text-center text-[12px] text-[color:var(--color-muted-dim)]">
                Select another day, or log a trade for this session.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {selectedTrades.map((trade) => (
                  <li key={trade.id}>
                    <Link
                      href={`/ledger/${trade.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 px-3 py-2 hover:border-[color:var(--color-blue-500)]/40"
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[11.5px] text-white">{trade.symbol}</span>
                        <span className={`text-[10px] ${trade.direction === 'long' ? 'text-[color:var(--color-gain)]' : 'text-[color:var(--color-loss)]'}`}>
                          {trade.direction === 'long' ? 'L' : 'S'}
                        </span>
                        <span className="text-[10px] text-[color:var(--color-muted-dim)]">
                          {accountName.get(trade.accountId) ?? ''}
                        </span>
                      </span>
                      <span className={`font-mono text-[11.5px] ${pnlClass(trade.pnlOverride ?? trade.netPnl)}`}>
                        {money(trade.pnlOverride ?? trade.netPnl, user.currency, true)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {selectedReview ? (
              <div className="mt-4 rounded-lg border border-[color:var(--color-line-soft)] bg-black/20 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[color:var(--color-muted-dim)]">Review</p>
                  <Badge tone="info">Plan {selectedReview.planAdherence ?? '—'}/10</Badge>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                  {selectedReview.lessons || selectedReview.wentWell || selectedReview.notes || 'Review saved without notes.'}
                </p>
                <Link href={`/review?date=${selectedDate}`} className="mt-2 inline-block text-[11px] text-[color:var(--color-blue-300)] hover:text-white">
                  Open in Review Room →
                </Link>
              </div>
            ) : (
              <div className="mt-4">
                <Link
                  href={`/review?date=${selectedDate}`}
                  className="block rounded-lg border border-dashed border-[color:var(--color-line)] px-3 py-2 text-center text-[11px] text-[color:var(--color-muted)] hover:text-white"
                >
                  No review for this day — write one
                </Link>
              </div>
            )}
          </Panel>

          <Panel title="Screenshots" description="Attached to this day's trades.">
            {selectedTrades.length === 0 ? (
              <p className="py-3 text-center text-[11.5px] text-[color:var(--color-muted-dim)]">Nothing to show.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedTrades.map((trade) => (
                  <Link
                    key={trade.id}
                    href={`/ledger/${trade.id}`}
                    className="rounded-lg border border-[color:var(--color-line-soft)] px-2.5 py-1.5 text-[11px] text-[color:var(--color-muted)] hover:text-white"
                  >
                    {trade.symbol} · view gallery
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {trades.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<CalendarDays size={22} />}
            title="Nothing on the calendar yet"
            description="The calendar fills as soon as trades are recorded. Add one manually or import a broker export."
          />
        </div>
      ) : null}

      <div className="mt-4">
        <Notice tone="info" title="Trading day boundary">
          Trades are grouped by exit time in {user.timezone}. When the session boundary is set to {user.sessionEnd}, a
          trade closed after it belongs to the next trading day. Today is {formatDateTime(new Date(), user.timezone)}.
        </Notice>
      </div>
    </div>
  );
}
