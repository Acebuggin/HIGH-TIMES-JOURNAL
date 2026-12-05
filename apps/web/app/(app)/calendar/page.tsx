import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, EmptyState, Notice } from '@/components/ui';
import { PageHeader, Panel } from '@/components/terminal/widgets';
import { requireUser } from '@/lib/auth/session';
import { listTrades } from '@/lib/services/trades';
import { listReviews } from '@/lib/services/reviews';
import { listAccounts } from '@/lib/services/accounts';
import { calendarMonth, dayBuckets } from '@htt/analytics';
import { money, pct, pnlClass, formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Trading Calendar' };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayInMonth(date: string, targetMonth: string): string {
  if (date.startsWith(targetMonth)) return date;
  const [year, month] = targetMonth.split('-').map(Number) as [number, number];
  const lastDay = new Date(year, month, 0).getDate();
  const requestedDay = Number(date.slice(8, 10)) || 1;
  return `${targetMonth}-${String(Math.min(requestedDay, lastDay)).padStart(2, '0')}`;
}

function monthName(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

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
  const requestedDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;
  const selectedDate =
    requestedDate && requestedDate.startsWith(monthParam)
      ? requestedDate
      : monthParam === todayKey.slice(0, 7)
        ? todayKey
        : `${monthParam}-01`;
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
  const selectedNet = selectedTrades.reduce((sum, trade) => sum + (trade.pnlOverride ?? trade.netPnl), 0);
  const selectedScreenshots = days.find((day) => day.date === selectedDate)?.screenshots ?? 0;

  const prev = monthIndex === 0 ? `${year - 1}-12` : `${year}-${String(monthIndex).padStart(2, '0')}`;
  const next = monthIndex === 11 ? `${year + 1}-01` : `${year}-${String(monthIndex + 2).padStart(2, '0')}`;
  const leadingBlanks = new Date(year, monthIndex, 1).getDay();
  const monthLabel = new Date(year, monthIndex, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const maxAbs = Math.max(1, ...days.map((day) => Math.abs(day.netPnl)));
  const selectedLabel = new Date(`${selectedDate}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div>
      <PageHeader
        title="Trading Calendar"
        description={`${monthLabel} · ${monthTrades} trade${monthTrades === 1 ? '' : 's'} · ${greenDays} green / ${redDays} red sessions`}
        actions={
          <div className="flex items-center gap-1">
            <Link
              href={`/calendar?month=${prev}&date=${dayInMonth(selectedDate, prev)}`}
              aria-label={`Previous month, ${monthName(prev)}`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[color:var(--color-line)] px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              <ChevronLeft size={13} />
              <span className="hidden sm:inline">{monthName(prev)}</span>
            </Link>
            <Link
              href={`/calendar?month=${todayKey.slice(0, 7)}&date=${todayKey}`}
              className="inline-flex h-8 items-center rounded-md border border-[color:var(--color-line)] px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              Today
            </Link>
            <Link
              href={`/calendar?month=${next}&date=${dayInMonth(selectedDate, next)}`}
              aria-label={`Next month, ${monthName(next)}`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[color:var(--color-line)] px-2.5 text-[11.5px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
            >
              <span className="hidden sm:inline">{monthName(next)}</span>
              <ChevronRight size={13} />
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-line-soft)] px-4 py-3">
            <div className="flex items-center gap-2">
              <CalendarDays size={14} className="text-[color:var(--color-blue-300)]" />
              <h2 className="text-[13px] font-semibold text-[color:var(--color-ink)]">{monthLabel}</h2>
            </div>
            <Badge tone={monthNet >= 0 ? 'gain' : 'loss'}>{money(monthNet, user.currency, true)}</Badge>
          </div>

          <dl className="grid grid-cols-2 divide-y divide-[color:var(--color-line-soft)] border-b border-[color:var(--color-line-soft)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              ['Month net', money(monthNet, user.currency, true), monthNet >= 0 ? 'gain' : 'loss'],
              ['Trades', String(monthTrades), 'neutral'],
              ['Win rate', pct(monthTrades ? monthWins / monthTrades : null), 'neutral'],
              ['Sessions', `${greenDays} green · ${redDays} red`, 'neutral'],
            ].map(([label, value, tone]) => (
              <div key={label} className="px-4 py-2.5">
                <dt className="text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">{label}</dt>
                <dd
                  className={`mt-0.5 font-mono text-[13px] ${
                    tone === 'gain'
                      ? 'text-[color:var(--color-gain)]'
                      : tone === 'loss'
                        ? 'text-[color:var(--color-loss)]'
                        : 'text-[color:var(--color-ink)]'
                  }`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="p-3 sm:p-4">
            <div className="mb-1.5 grid grid-cols-7 gap-px">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-1 text-center text-[9.5px] font-medium uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-[color:var(--color-line)] bg-[color:var(--color-line)]">
              {Array.from({ length: leadingBlanks }).map((_, index) => (
                <div key={`blank-${index}`} className="min-h-[64px] bg-[color:var(--color-sidebar)] sm:min-h-[82px]" />
              ))}
              {days.map((day) => {
                const intensity = Math.min(Math.abs(day.netPnl) / maxAbs, 1);
                const isSelected = day.date === selectedDate;
                const isToday = day.date === todayKey;
                return (
                  <Link
                    key={day.date}
                    href={`/calendar?month=${monthParam}&date=${day.date}`}
                    aria-current={isSelected ? 'date' : undefined}
                    className={`group relative flex min-h-[64px] flex-col p-1.5 transition-colors sm:min-h-[82px] sm:p-2 ${
                      isSelected
                        ? 'z-10 ring-1 ring-inset ring-[color:var(--color-blue-400)]'
                        : 'hover:brightness-110'
                    }`}
                    style={{
                      background:
                        day.trades === 0
                          ? 'var(--color-panel)'
                          : day.netPnl >= 0
                            ? `rgba(114,199,132,${0.045 + intensity * 0.13})`
                            : `rgba(248,113,113,${0.045 + intensity * 0.13})`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] ${
                          isToday
                            ? 'inline-flex h-4 min-w-4 items-center justify-center rounded bg-white px-1 font-semibold text-black'
                            : isSelected
                              ? 'font-semibold text-[color:var(--color-ink)]'
                              : 'text-[color:var(--color-muted)]'
                        }`}
                      >
                        {Number(day.date.slice(8))}
                      </span>
                      <div className="flex items-center gap-1">
                        {day.screenshots > 0 ? (
                          <span
                            className="text-[8.5px] text-[color:var(--color-muted-dim)]"
                            title={`${day.screenshots} screenshot${day.screenshots === 1 ? '' : 's'}`}
                          >
                            ◧{day.screenshots}
                          </span>
                        ) : null}
                        {day.hasReview ? (
                          <span
                            className="h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]"
                            title="Review written"
                          />
                        ) : null}
                      </div>
                    </div>

                    {day.trades > 0 ? (
                      <div className="mt-auto min-w-0">
                        <p className={`truncate text-[10.5px] font-medium tnum ${pnlClass(day.netPnl)}`}>
                          {money(day.netPnl, user.currency, true)}
                        </p>
                        <p className="truncate text-[9px] text-[color:var(--color-muted-dim)]">
                          {day.trades}t · {pct(day.winRate, 0)}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-auto text-[9px] text-[color:var(--color-muted-dim)]">—</p>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-[color:var(--color-muted-dim)]">
              <span>{monthTrades} trade{monthTrades === 1 ? '' : 's'}</span>
              <span>{monthWins} wins</span>
              <span>win rate {pct(monthTrades ? monthWins / monthTrades : null)}</span>
              <span className="inline-flex items-center gap-1">◧ screenshots</span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1 w-1 rounded-full bg-[color:var(--color-blue-400)]" /> review written
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Panel
            title={selectedLabel}
            description={
              selectedTrades.length > 0
                ? `${selectedTrades.length} trade${selectedTrades.length === 1 ? '' : 's'} · ${money(selectedNet, user.currency, true)}`
                : 'No trades closed on this trading day.'
            }
            actions={
              selectedTrades.length > 0 ? (
                <Badge tone={selectedNet >= 0 ? 'gain' : 'loss'}>{money(selectedNet, user.currency, true)}</Badge>
              ) : null
            }
          >
            {selectedTrades.length === 0 ? (
              <p className="py-5 text-center text-[12px] text-[color:var(--color-muted-dim)]">
                Select another day, or log a trade for this session.
              </p>
            ) : (
              <ul className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
                {selectedTrades.map((trade) => (
                  <li key={trade.id}>
                    <Link
                      href={`/ledger/${trade.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-[color:var(--color-line-soft)]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12px] text-[color:var(--color-ink)]">{trade.symbol}</span>
                          <span
                            className={`text-[9.5px] font-medium ${
                              trade.direction === 'long'
                                ? 'text-[color:var(--color-gain)]'
                                : 'text-[color:var(--color-loss)]'
                            }`}
                          >
                            {trade.direction === 'long' ? 'LONG' : 'SHORT'}
                          </span>
                          {trade.imageCount ? (
                            <span className="text-[9.5px] text-[color:var(--color-muted-dim)]">◧{trade.imageCount}</span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[10.5px] text-[color:var(--color-muted-dim)]">
                          {new Date(trade.exitTime).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: user.timezone,
                          })}{' '}
                          · {accountName.get(trade.accountId) ?? 'Account'}
                        </p>
                      </div>
                      <span className={`shrink-0 font-mono text-[12px] ${pnlClass(trade.pnlOverride ?? trade.netPnl)}`}>
                        {money(trade.pnlOverride ?? trade.netPnl, user.currency, true)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {selectedReview ? (
              <div className="mt-3 border-l-2 border-[color:var(--color-blue-500)] pl-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[color:var(--color-muted-dim)]">Review</p>
                  <Badge tone="info">Plan {selectedReview.planAdherence ?? '—'}/10</Badge>
                </div>
                <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-relaxed text-[color:var(--color-muted)]">
                  {selectedReview.lessons ||
                    selectedReview.wentWell ||
                    selectedReview.notes ||
                    'Review saved without notes.'}
                </p>
                <Link
                  href={`/review?date=${selectedDate}`}
                  className="mt-1.5 inline-block text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]"
                >
                  Open in Review Room →
                </Link>
              </div>
            ) : (
              <Link
                href={`/review?date=${selectedDate}`}
                className="mt-3 block rounded border border-dashed border-[color:var(--color-line)] px-3 py-2 text-center text-[11px] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]"
              >
                No review for this day — write one
              </Link>
            )}
          </Panel>

          <Panel
            title="Screenshots"
            description={`${selectedScreenshots} attached to this day's trades.`}
            actions={
              <Link href="/vault" className="text-[11px] text-[color:var(--color-blue-300)] hover:text-[color:var(--color-ink)]">
                Trade Vault
              </Link>
            }
          >
            {selectedTrades.length === 0 ? (
              <p className="py-4 text-center text-[11.5px] text-[color:var(--color-muted-dim)]">Nothing to show.</p>
            ) : (
              <ul className="divide-y divide-[color:var(--color-line-soft)] border-y border-[color:var(--color-line-soft)]">
                {selectedTrades.map((trade) => (
                  <li key={trade.id}>
                    <Link
                      href={`/ledger/${trade.id}`}
                      className="flex items-center justify-between gap-3 py-2 text-[11px] text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]"
                    >
                      <span className="font-mono text-[11.5px] text-[color:var(--color-ink)]">{trade.symbol}</span>
                      <span className="text-[10.5px] text-[color:var(--color-muted-dim)]">
                        {trade.imageCount ? `${trade.imageCount} image${trade.imageCount === 1 ? '' : 's'}` : 'No images'} ·
                        view gallery
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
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
